# ⚡ Prowider Mini Lead Distribution System

A fully-featured, production-ready full-stack Lead Generation and Fair Distribution System built with **Next.js**, **Mongoose (MongoDB)**, and **Vanilla CSS**. This system is engineered for absolute database consistency, extreme concurrency resilience, and real-time dashboard responsiveness.

---

## 🚀 Key Features

1. **Service Enquiry Intake (`/request-service`)**: Customer-facing form allowing users to submit enquiries with full form validation and duplicate lead prevention.
2. **Dynamic Lead Distribution Engine**:
   - **Mandatory Providers**: Pre-configured service rules automatically route specific service leads to mandatory providers first (if they have monthly quota available).
   - **Fair Pool Distribution (Round-Robin)**: Remaining slots are filled fairly from a pool of eligible providers using an atomic round-robin cursor.
   - **Monthly Quota Enforcement**: Providers are capped dynamically at **10 leads per month** (calculated dynamically by counting active assignments).
3. **Real-Time Provider Dashboard (`/dashboard`)**: Displays provider status, monthly quota consumption, and detailed lead cards instantly as new leads arrive. Powered by Server-Sent Events (SSE) and an automated long-polling fallback for serverless hosting compatibility (Vercel).
4. **Resilient Webhook Endpoint (`/api/webhook/reset-quota`)**: Exposes an idempotent endpoint to reset quotas, clear leads, and reset allocation cursors, fully protected against network retries.
5. **Robust Concurrency Handling**: Built from the ground up using **MongoDB Multi-Document Transactions**, **Atomic Updates**, and a custom **Transaction Retry Jitter Loop** to guarantee a 100% success rate under high concurrent load.
6. **Advanced Test Bench (`/test-tools`)**: Provides administrative tools to trigger the idempotent reset webhook, test duplicate lead submissions, and generate **10 leads concurrently** to stress-test the allocation engine.

---

## 🛠 Tech Stack

- **Framework**: Next.js 16 (App Router)
- **Database**: MongoDB Atlas (supports Replica Sets required for Transactions)
- **Object Modeling**: Mongoose
- **Styling**: Vanilla CSS (Rich Custom Theme with Dark Mode & Glassmorphism)
- **State/Real-Time**: Node.js `EventEmitter` + Server-Sent Events (SSE) + 10s Active Fallback Polling

---

## 🏃‍♂️ Getting Started

### 1. Prerequisites
- Node.js (v18 or higher recommended)
- A MongoDB Atlas cluster (a free M0 shared tier works perfectly as it runs a replica set and supports multi-document transactions out-of-the-box).

### 2. Environment Setup
Create a `.env.local` file in the root of the project (if not already present) and populate it with your MongoDB Atlas connection string:

```env
MONGODB_URI=mongodb+srv://<username>:<password>@cluster0.xxxx.mongodb.net/prowider?retryWrites=true&w=majority
```

### 3. Install Dependencies
```bash
npm install
```

### 4. Seed the Database
Run the pre-configured seeding script to wipe existing test data and populate the database with default services, 8 providers, mandatory routing rules, fair pools, and cursors:
```bash
npm run seed
```

*Seeded Configuration:*
- **Services**:
  - `Service 1`
  - `Service 2`
  - `Service 3`
- **Providers**: 8 providers (Provider 1 to Provider 8), each initialized with a 10 monthly quota.
- **Mandatory Routing Rules**:
  - `Service 1` leads must always go to **Provider 1**.
  - `Service 2` leads must always go to **Provider 5**.
  - `Service 3` leads must always go to **Provider 1** and **Provider 4**.
- **Fair Allocation Pools**:
  - `Service 1`: **Providers 2, 3, and 4**
  - `Service 2`: **Providers 6, 7, and 8**
  - `Service 3`: **Providers 2, 3, 5, 6, 7, and 8**

### 5. Run the Application
Start the development server with Webpack transpilation (bypassing macOS platform bindings SWC differences):
```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser to view the application.

---

## 🧠 Core Engineering Architecture

### 1. The Allocation Algorithm
Every service lead is distributed to **exactly 3 providers** according to the following strict business logic executed in a single atomic sequence:

```mermaid
graph TD
    A[New Lead Submitted] --> B[Retrieve Service Routing Rules & Fair Pool]
    B --> C[Step 1: Check Mandatory Providers]
    C --> D{Mandatory Provider Available & Under Quota?}
    D -- Yes --> E[Assign Lead & Deduct Slot]
    D -- No --> F[Skip Provider]
    E --> G{3 Providers Assigned?}
    F --> G
    G -- Yes --> H[Save Assignments & Commit]
    G -- No --> I[Step 2: Fair Pool Round-Robin]
    I --> J[Fetch Current Allocation Cursor Index]
    J --> K[Retrieve Next Provider from Pool]
    K --> L{Provider Already Assigned or Over Quota?}
    L -- Yes --> M[Increment Cursor Pos & Try Next]
    L -- No --> N[Assign Lead & Deduct Slot]
    N --> O{3 Providers Assigned?}
    M --> O
    O -- No --> K
    O -- Yes --> P[Update Allocation Cursor to New Position]
    P --> H
```

### 2. Concurrency Handling & Write Conflicts
In high-throughput environments, multiple clients may submit leads for the same service simultaneously. This creates a classic **race condition** when reading and incrementing the service's `AllocationCursor` or counting provider quotas.

To address this, our system implements:
- **MongoDB Multi-Document Transactions**: Wraps the entire lookup, allocation, cursor update, and assignment insertion process into a single transaction session to ensure **isolation** and **atomicity**.
- **Atomic Cursor Updates**: Uses MongoDB's atomic `findOneAndUpdate` operation to fetch and increment the round-robin cursor index in a single, blocking database operation.
- **Randomized Jitter Retry Loop**: When MongoDB detects concurrent modifications on the same document inside a transaction, it aborts conflicting operations and returns a `WriteConflict` error (error code `112` / `TransientTransactionError`).
  Our backend intercepts this transient error and automatically retries the entire transaction up to **10 times** using a randomized jitter delay (`Math.random() * 200 + 50` ms), ensuring **100% assignment success rate** without dropping requests:
  ```javascript
  const maxRetries = 10;
  let attempt = 0;
  while (attempt < maxRetries) {
    attempt++;
    const session = await mongoose.startSession();
    session.startTransaction();
    try {
      // ... perform allocation logic ...
      await session.commitTransaction();
      return assignments;
    } catch (error) {
      await session.abortTransaction();
      const isTransient = error.errorLabels?.includes('TransientTransactionError') || error.code === 112;
      if (isTransient && attempt < maxRetries) {
        await new Promise(r => setTimeout(r, Math.random() * 200 + 50));
        continue;
      }
      throw error;
    } finally {
      session.endSession();
    }
  }
  ```

### 3. Duplicate Lead Prevention
To prevent customers from submitting duplicate enquiries (e.g. double-clicking submit or refreshing page), we enforce a unique compound index on the `Lead` schema:
```javascript
LeadSchema.index({ phone: 1, serviceId: 1 }, { unique: true });
```
If a customer attempts to submit a lead with the same phone number for the exact same service, the database blocks the write immediately. The API catches error code `11000` (duplicate key) and returns a clean, user-friendly `409 Conflict` response.

### 4. Webhook Idempotency
Our reset webhook (`POST /api/webhook/reset-quota`) resets quotas, clears leads, and restarts cursors. Webhooks are prone to network retries where the provider may send the same reset payload multiple times. 

To ensure **idempotency**, we use a **Pre-Logging De-duplication Strategy**:
1. Every webhook call must contain an `idempotencyKey`.
2. Inside a database transaction, we query the `WebhookLog` collection for the key.
3. If the key exists, we abort the transaction and return a successful response with the previous execution metadata immediately (no action repeated).
4. If it doesn't exist, we insert the `WebhookLog` document **first** in the transaction, and then proceed to wipe the leads and reset the cursors before committing. This guarantees that concurrent retries block each other and only one reset succeeds.

### 5. Real-Time SSE Stream with Hybrid Polling
To satisfy the real-time dashboard requirement under any hosting environment (including standard servers and serverless environments like Vercel):
- **Server-Sent Events (SSE)**: The `/api/sse` endpoint opens a persistent connection and listens to a global `EventEmitter` singleton. When a new lead is assigned, the backend immediately pushes the new assignment data down the stream.
- **Hartbeat Keeping**: A 30s heartbeat interval runs on the server to prevent firewalls and reverse proxies from dropping idle connections.
- **Hybrid Polling Fallback**: Since serverless hosting platforms (like Vercel) limit stream durations or buffer responses, the frontend dashboard implements a **hybrid polling mechanism** that refreshes the dashboard data every 10 seconds. This acts as a robust failover, ensuring that even if the SSE stream is severed or unsupported by the host, the dashboard remains up-to-date.

---

## 🧪 Testing the System

You can run these integration tests directly using tools like Postman, `curl`, or the built-in **Test Tools** page (`/test-tools`):

### 1. Test Single Lead Allocation
Submit a lead for Service 1:
```bash
curl -X POST -H "Content-Type: application/json" -d '{
  "name": "Jane Doe",
  "phone": "9876543211",
  "city": "San Francisco",
  "serviceId": 1,
  "description": "Office relocation"
}' http://localhost:3000/api/leads
```
*Expected Result:* Success response returning the lead ID and assigning it to Provider 1 (mandatory) and the next two providers from the fair pool (Providers 2 & 3).

### 2. Test Duplicate Prevention
Submit the exact same request again.
*Expected Result:* `409 Conflict` with message `"You have already submitted an enquiry for this service."`

### 3. Test Webhook Idempotency
Call the reset webhook twice with the same key:
```bash
# Call 1
curl -X POST -H "Content-Type: application/json" -d '{"idempotencyKey": "reset-may-2026"}' http://localhost:3000/api/webhook/reset-quota
# Call 2
curl -X POST -H "Content-Type: application/json" -d '{"idempotencyKey": "reset-may-2026"}' http://localhost:3000/api/webhook/reset-quota
```
*Expected Result:* First call returns success (`success: true`). Second call returns success `false` with message `"Webhook already processed (idempotent)"`.

### 4. Test Concurrency
Visit `/test-tools` and click **"Concurrently Generate 10 Leads"** or call:
```bash
curl -X POST http://localhost:3000/api/test/generate-leads
```
*Expected Result:* The console logs will print the retries caught and resolved. The API returns `successCount: 10, failCount: 0`. The dashboard at `/dashboard` immediately shows all assignments.
