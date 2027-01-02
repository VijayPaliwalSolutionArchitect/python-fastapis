from typing import Annotated
from fastapi import Depends
from sqlmodel import Session, SQLModel, create_engine
from python_fastapi_crud.config import settings

# SQLite only allows one thread by default; FastAPI uses multiple threads per request
connect_args = (
    {"check_same_thread": False} if settings.database_url.startswith("sqlite") else {}
)

# The Engine manages the actual connection pool to employees.db (echo=True logs SQL queries)
engine = create_engine(settings.database_url, echo=True, connect_args=connect_args)


def create_db_and_tables() -> None:
    # Looks at all classes with table=True and creates their SQL tables if missing
    SQLModel.metadata.create_all(engine)


def get_session():
    # Opens a database session for ONE request and guarantees it closes afterward
    with Session(engine) as session:
        yield session


# Reusable Dependency Injection shortcut so routes just write `session: SessionDep`
SessionDep = Annotated[Session, Depends(get_session)]
