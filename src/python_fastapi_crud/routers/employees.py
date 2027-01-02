from fastapi import APIRouter, HTTPException, status
from sqlalchemy.exc import IntegrityError
from sqlmodel import select

from python_fastapi_crud.database import SessionDep
from python_fastapi_crud.models import (
    Employee,
    EmployeeCreate,
    EmployeePublic,
    EmployeeUpdate,
)

router = APIRouter(prefix="/employees", tags=["Employees"])


@router.post("/", response_model=EmployeePublic, status_code=status.HTTP_201_CREATED)
def create_employee(data: EmployeeCreate, session: SessionDep):
    employee = Employee.model_validate(data)
    session.add(employee)
    try:
        session.commit()
    except IntegrityError:
        session.rollback()
        raise HTTPException(status_code=409, detail="Email already exists")
    session.refresh(employee)
    return employee


@router.get("/", response_model=list[EmployeePublic])
def get_all_employees(session: SessionDep):
    return session.exec(select(Employee)).all()


@router.get("/{employee_id}", response_model=EmployeePublic)
def get_one_employee(employee_id: int, session: SessionDep):
    employee = session.get(Employee, employee_id)
    if not employee:
        raise HTTPException(status_code=404, detail="Employee not found")
    return employee


@router.patch("/{employee_id}", response_model=EmployeePublic)
def update_employee(employee_id: int, data: EmployeeUpdate, session: SessionDep):
    employee = session.get(Employee, employee_id)
    if not employee:
        raise HTTPException(status_code=404, detail="Employee not found")

    changes = data.model_dump(exclude_unset=True)
    employee.sqlmodel_update(changes)
    session.add(employee)
    try:
        session.commit()
    except IntegrityError:
        session.rollback()
        raise HTTPException(status_code=409, detail="Email already exists")
    session.refresh(employee)
    return employee


@router.delete("/{employee_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_employee(employee_id: int, session: SessionDep):
    employee = session.get(Employee, employee_id)
    if not employee:
        raise HTTPException(status_code=404, detail="Employee not found")
    session.delete(employee)
    session.commit()
