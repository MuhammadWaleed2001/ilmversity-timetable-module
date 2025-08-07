import {FC} from 'react'

import {TIMETABLE_SUBCATEGORIES} from './utils'

interface ConstraintItemProps {
  constraint: any
  parsedData: any
  onEdit?: () => void
  onDelete?: () => void
  selectedConstraint: any
  isDuplicate?: boolean
}

const ConstraintItem: FC<ConstraintItemProps> = ({
  parsedData,
  onEdit,
  onDelete,
  selectedConstraint,
  isDuplicate = false,
}: any) => {
  return (
    <div
      className={`d-flex align-items-center rounded p-5 mb-7 ${
        isDuplicate ? 'blink' : 'bg-light-primary'
      }`}
    >
      <div className='flex-grow-1 me-2'>
        <p className='fw-bold text-gray-800 text-hover-primary fs-6'>{selectedConstraint.name}</p>
        {selectedConstraint?.id !== TIMETABLE_SUBCATEGORIES.COURSE_ALLOCATION_TEACHER_SPECIFIC ? (
          Object.entries(parsedData).map(([key, value]) => (
            <span key={key} className='text-muted fw-semibold d-block'>
              {key === 'teacherId'
                ? 'Teacher'
                : key === 'subjectId'
                  ? 'Subject'
                  : key === 'classId'
                    ? 'Class'
                    : key === 'start_time'
                      ? 'Start Time'
                      : key === 'end_time'
                        ? 'End Time'
                        : key === 'type'
                          ? 'Type'
                          : key}
              : {`${value}`}
            </span>
          ))
        ) : (
          <div key={1}>
            <span className='text-muted fw-semibold d-block'>Class: {parsedData.className}</span>
            <span className='text-muted fw-semibold d-block'>
              Subject: {parsedData.subjectName}
            </span>
            <span className='text-muted fw-semibold d-block'>
              Teacher: {parsedData.teacherName}
            </span>
          </div>
        )}
      </div>
      {/* Commented out edit and delete buttons for Course Allocation */}
      {selectedConstraint?.id !== TIMETABLE_SUBCATEGORIES.COURSE_ALLOCATION_TEACHER_SPECIFIC && (
        <div className='ms-4'>
          {onEdit && (
            <button className='btn btn-sm m-1 btn-light-warning btn-icon' onClick={onEdit}>
              <i className='fas fa-pen'></i>
            </button>
          )}
          {onDelete && (
            <button className='btn btn-sm m-1 btn-light-danger btn-icon' onClick={onDelete}>
              <i className='fas fa-trash-can'></i>
            </button>
          )}
        </div>
      )}
    </div>
  )
}

export default ConstraintItem
