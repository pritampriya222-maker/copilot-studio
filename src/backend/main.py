import sys
from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import RedirectResponse

from app.persistence.database import init_db, SessionLocal
from app.persistence.seeder import seed_database
from app.api.routers import (
    agents, conversations, telemetry, analytics, audit, rbac, users, integrations, health
)

@asynccontextmanager
async def lifespan(app: FastAPI):
    # Initialize DB & Seeder
    init_db()
    db = SessionLocal()
    try:
        seed_database(db)
    finally:
        db.close()
    yield

app = FastAPI(
    title="Enterprise Agent Governance & Observability Platform API",
    version="1.0.0",
    description="Single-tenant governance, access control, sharing auditability, and telemetry perimeter for Microsoft Copilot Studio & Entra ID (Python FastAPI)",
    lifespan=lifespan
)

# CORS configuration for Next.js frontend
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Include Routers with /api prefix (primary API boundary)
api_v1_routers = [
    agents.router,
    conversations.router,
    telemetry.router,
    analytics.router,
    audit.router,
    rbac.router,
    users.router,
    integrations.router,
    health.router,
]

for router in api_v1_routers:
    app.include_router(router, prefix="/api")
    app.include_router(router) # Fallback without /api prefix for flexibility

@app.get("/swagger", include_in_schema=False)
def swagger_redirect():
    return RedirectResponse(url="/docs")

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="0.0.0.0", port=5150, reload=True)
