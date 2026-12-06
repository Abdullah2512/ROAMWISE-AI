
from fastapi import APIRouter, Depends
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.api.auth import router as auth_router
from app.api.deps import get_db
from app.api.tours import router as tours_router
from app.api.bookings import router as bookings_router
from app.api.payments import router as payments_router
from app.api.customer_dashboard import router as customer_dashboard_router
from app.api.admin_dashboard import router as admin_dashboard_router
from app.api.travel_planner import router as travel_planner_router

router = APIRouter()
router.include_router(auth_router, prefix="/auth", tags=["authentication"])
router.include_router(tours_router, tags=["tours", "destinations"])
router.include_router(bookings_router, tags=["bookings", "departures"])
router.include_router(payments_router, tags=["payments"])
router.include_router(customer_dashboard_router, tags=["customer dashboard"])
router.include_router(admin_dashboard_router, tags=["admin dashboard"])
router.include_router(travel_planner_router, tags=["AI travel planner"])


@router.get("/health")
def health():
    return {
        "status": "healthy",
        "message": "RoamWise AI API is working!"
    }


@router.get("/db-check")
def database_check(db: Session = Depends(get_db)):
    db.execute(text("SELECT 1"))

    return {
        "status": "connected",
        "message": "Supabase database connected successfully!"
    }
