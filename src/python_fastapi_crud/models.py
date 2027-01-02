from decimal import Decimal
from pydantic import EmailStr
from sqlmodel import Field as SQLField, SQLModel


# Shared fields (SQLField) used by Create, Table, and Public response
class EmployeeBase(SQLModel):
    name: str = SQLField(min_length=2, max_length=100)
    email: EmailStr = SQLField(unique=True, index=True)
    department: str = SQLField(min_length=2, max_length=50)
    role: str = SQLField(min_length=2, max_length=50)
    salary: Decimal = SQLField(gt=0, max_digits=10, decimal_places=2)
    is_active: bool = SQLField(default=True)


# Database table (creates the "employee" table in employees.db)
class Employee(EmployeeBase, table=True):
    id: int | None = SQLField(default=None, primary_key=True)


# Input when creating an employee (no id needed)
class EmployeeCreate(EmployeeBase):
    pass


# Output returned by API (includes ALL EmployeeBase fields + id)
class EmployeePublic(EmployeeBase):
    id: int


# Input when updating an employee (all fields optional)
class EmployeeUpdate(SQLModel):
    name: str | None = None
    email: EmailStr | None = None
    department: str | None = None
    role: str | None = None
    salary: Decimal | None = None
    is_active: bool | None = None
