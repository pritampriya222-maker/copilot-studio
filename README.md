# Enterprise Agent Governance & Observability Platform

A single-tenant enterprise governance, access control, audit, and observability platform for organizations using **Microsoft Entra ID** and **Microsoft Copilot Studio**.

---

## Quick Start Guide: How to Start and View the Website

Follow these steps to run the application locally without requiring active Azure or Microsoft cloud credentials (runs in full deterministic Mock Mode).

### Prerequisites
- **Python 3.10+** (for the FastAPI backend API)
- **Node.js (v18+ or v20+)** (for the Next.js frontend application)

---

### Step 1: Start the Backend API Server
Open a terminal in the `src/backend` directory and run:

```bash
# Install Python dependencies (first time only)
pip install -r requirements.txt

# Start the FastAPI server on port 5150
python -m uvicorn main:app --host 0.0.0.0 --port 5150 --reload
```

> **Note:** On startup, the backend automatically initializes seed data (enterprise users, departments, Copilot Studio agents, access matrices, conversation sessions, telemetry, and security audit logs). The Swagger UI will be available at `http://localhost:5150/docs` (or `/swagger`).

---

### Step 2: Start the Frontend Application
Open a **second** terminal window in the project root directory and run:

```bash
# Navigate to the frontend directory
cd src/frontend

# Install dependencies (first time only)
npm install

# Start the Next.js dev server
npm run dev
```

---

### Step 3: Open the Website in Your Browser
Once both servers are running, open your web browser and navigate to:

👉 **[http://localhost:3000](http://localhost:3000)**

You will land on the **Executive Governance Dashboard** with live access to all major platform screens:
- **Dashboard**: [http://localhost:3000/dashboard](http://localhost:3000/dashboard)
- **Agent Catalog & Fleet**: [http://localhost:3000/agents](http://localhost:3000/agents)
- **Agent Detail Hub**: [http://localhost:3000/agents/ag-10000000-0000-0000-0000-000000000001](http://localhost:3000/agents/ag-10000000-0000-0000-0000-000000000001)
- **Access & Sharing Matrix**: [http://localhost:3000/access](http://localhost:3000/access)
- **Users**: [http://localhost:3000/users](http://localhost:3000/users)
- **Groups**: [http://localhost:3000/groups](http://localhost:3000/groups)
- **Observability & Traces**: [http://localhost:3000/observability](http://localhost:3000/observability)
- **Conversations & Transcripts**: [http://localhost:3000/conversations](http://localhost:3000/conversations)
- **Analytics**: [http://localhost:3000/analytics](http://localhost:3000/analytics)
- **Audit Trail**: [http://localhost:3000/audit](http://localhost:3000/audit)
- **Administration & RBAC**: [http://localhost:3000/admin](http://localhost:3000/admin)
- **Microsoft Integration Status**: [http://localhost:3000/admin/integrations](http://localhost:3000/admin/integrations)

---

## Key Principles
- **Copilot Studio is Authoritative for Authoring & Runtime:** The platform does **not** replace Copilot Studio as the authoring canvas. Employees create and edit agents in the Microsoft ecosystem.
- **Enterprise Governance Perimeter:** Our application provides centralized oversight, inventory tracking, fine-grained access control, sharing auditability, conversation observability, tool telemetry, and operational intelligence.
- **Provider / Adaptor Pattern:** Microsoft services (Entra ID, Dataverse, App Insights, Azure Monitor, Purview) are isolated behind explicit provider interfaces.
- **Realistic Mock-First Architecture:** The platform operates fully locally with high-fidelity deterministic mock providers without requiring live Azure or Copilot Studio subscriptions.

---

## Documentation Index
- [System Architecture](docs/architecture.md)
- [Domain Model & Entities](docs/domain-model.md)
- [Role-Based Access Control (RBAC) & Agent Access](docs/rbac.md)
- [Microsoft Integration Strategy & Assumptions Matrix](docs/integration-strategy.md)
- [Enterprise Observability & Telemetry](docs/observability.md)
- [Local Development & Setup Guide](docs/development.md)
- [Agent & Engineering Directives](AGENTS.md)
