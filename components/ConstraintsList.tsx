import React, {FC, useCallback, useEffect, useState} from 'react'
import {Modal} from 'react-bootstrap'
import {useIntl} from 'react-intl'
import {useDispatch} from 'react-redux'
import {toast} from 'react-toastify'
import {getClasses} from 'setup/redux/Actions/Class/class'
import {getTeacherList} from 'setup/redux/Actions/School/Teacher/teacher'
import {getSubjects} from 'setup/redux/Actions/Subject/subject'
import {deleteConstraint, getAllConstraints} from 'setup/redux/Actions/Timetable/timetable'
import Swal from 'sweetalert2'

import AddConstraint from '../AddConstraint'
import Edit from '../Edit'
import ConstraintItem from './ConstraintItem'
import {TIMETABLE_SUBCATEGORIES, dayMapping, formatOptions, getLabelById} from './utils'

interface Constraint {
  id: string
  data: string
}

interface Option {
  label: string
  value: string
}

interface ConstraintsListProps {
  constraintCategory: any
  selectedConstraint: any
  selectedLevelId: number | null
  selectedDurationId: number | null
}

const ConstraintsList: FC<ConstraintsListProps> = ({
  constraintCategory,
  selectedConstraint,
  selectedLevelId,
  selectedDurationId,
}) => {
  const intl = useIntl()
  const dispatch = useDispatch()
  const [showModalForm, setShowModalForm] = useState(false)
  const [showEditModal, setShowEditModal] = useState(false)
  const [constraintId, setConstraintId] = useState<string | null>(null)
  const [constraints, setConstraints] = useState<Constraint[]>([])
  const [loading, setLoading] = useState(false)
  const [shouldReloadForm, setShouldReloadForm] = useState(false)
  const [constraintToBeEdited, setConstraintTobeEdited] = useState({})

  const [teachers, setTeachers] = useState<Option[]>([])
  const [classes, setClasses] = useState<Option[]>([])
  const [subjects, setSubjects] = useState<Option[]>([])

  const isConstraintUnique = (() => {
    try {
      return (
        (selectedConstraint?.id !== TIMETABLE_SUBCATEGORIES.COURSE_ALLOCATION_TEACHER_SPECIFIC &&
          JSON.parse(selectedConstraint?.allowed_values || '{}')?.constraintUnique) ||
        false
      )
    } catch {
      return false
    }
  })()

  /** Fetch Constraints */
  const loadConstraints = useCallback(() => {
    setLoading(true)
    dispatch(
      getAllConstraints(
        {
          categoryId: constraintCategory?.id,
          subCategoryId: selectedConstraint?.id,
          level_id: selectedLevelId,
          duration_id: selectedDurationId,
        },
        (res: any) => {
          setConstraints(res.result)
          setLoading(false)
        },
        () => setLoading(false)
      )
    )
  }, [constraintCategory, selectedConstraint, dispatch, selectedLevelId, selectedDurationId])

  /** Fetch Teachers, Classes & Subjects */
  const loadData = useCallback(() => {
    dispatch(
      getTeacherList(
        {},
        (res: any) => setTeachers(formatOptions(res.result.data, 'full_name', 'id')),
        () => {}
      )
    )
    dispatch(
      getSubjects(
        {},
        (res: any) => setSubjects(formatOptions(res.result.data, 'name', 'id')),
        () => {}
      )
    )
    dispatch(
      getClasses(
        {},
        (res: any) => setClasses(formatOptions(res.result.data, 'name', 'id')),
        () => {}
      )
    )
  }, [dispatch])

  useEffect(() => {
    loadConstraints()
    loadData()

    if (shouldReloadForm) {
      setShowModalForm(false)
      setShowEditModal(false)
      setShouldReloadForm(false)
    }
  }, [loadConstraints, loadData, shouldReloadForm])

  /** Delete Constraint */
  const handleDeleteConstraint = (id: string) => {
    setLoading(true)
    dispatch(
      deleteConstraint(
        id,
        () => {
          setLoading(false)
          loadConstraints()
          toast.success(intl.formatMessage({id: 'SCHEDULE.TIMETABLE.CONSTRAINT_DELETE_SUCCESS'}))
        },
        () => {
          setLoading(false)
          toast.error(intl.formatMessage({id: 'GENERAL.SOMETHING_WENT_WRONG'}))
        }
      )
    )
  }

  /**
   * Parses the given constraint data string into a plain object.
   *
   * The function will replace single quotes with double quotes before parsing the string to JSON.
   * Then it will iterate through the parsed object and replace any IDs with the corresponding
   * labels from the `teachers`, `subjects` and `classes` arrays.
   *
   * If the key is 'day', it will map the value to the corresponding day name from the
   * `dayMapping` object.
   *
   * If the key is not recognized, it will convert the value to a string.
   */
  const parseConstraintData = (data: string) => {
    try {
      const parsedData = JSON.parse(data.replace(/'/g, '"'))
      // Remove level_id and duration_id from display
      const filteredEntries = Object.entries(parsedData).filter(
        ([key]) => key !== 'level_id' && key !== 'duration_id'
      )
      return filteredEntries.reduce((acc: Record<string, string>, [key, value]) => {
        acc[key] =
          key === 'teacherId'
            ? getLabelById(teachers, parseInt(String(value)) as unknown as string)
            : key === 'subjectId'
              ? getLabelById(subjects, value as string)
              : key === 'classId'
                ? getLabelById(classes, value as string)
                : key === 'day'
                  ? dayMapping[value as keyof typeof dayMapping] || 'Unknown Day'
                  : key === 'type'
                    ? String(value) // Display type field as-is (both/practical)
                    : String(value)
        return acc
      }, {})
    } catch (error) {
      console.error('Error parsing constraint data:', error)
      return {}
    }
  }
  const [duplicateConstraints, setDuplicateConstraints] = useState<string[]>([])

  // Add this useEffect to handle duplicate constraints
  useEffect(() => {
    if (shouldReloadForm && duplicateConstraints.length > 0) {
      setShowModalForm(false)
      setShouldReloadForm(false)

      // Wait for modal to close before showing toast
      setTimeout(() => {
        // Clear duplicate constraints after animation completes
        setTimeout(() => {
          setDuplicateConstraints([])
        }, 3500) // Animation duration (0.7s * 5 = 3.5s)
      }, 300) // Modal close transition
    }
  }, [shouldReloadForm, duplicateConstraints])

  // Add this CSS at the top of the file
  const blinkAnimation = `
  @keyframes blink {
    0% { opacity: 1; }
    50% { opacity: 0.3; }
    100% { opacity: 1; }
  }
  
  .blink {
    animation: blink 0.7s ease-in-out 5;
    background-color: #fff4de !important;
  }
  `

  return (
    <div className='card card-xl-stretch mb-5 mb-xl-8'>
      <style>{blinkAnimation}</style>
      <div className='card-header border-0 pt-5 d-flex justify-content-between align-items-center'>
        <h3 className='card-title fw-bold text-gray-900'>
          <span className='card-label fw-bolder text-dark'>
            {intl.formatMessage({id: 'Constraints'})}
          </span>
        </h3>
        {(!isConstraintUnique || (isConstraintUnique && constraints?.length === 0)) &&
          selectedConstraint?.id !== TIMETABLE_SUBCATEGORIES.COURSE_ALLOCATION_TEACHER_SPECIFIC && (
            <button
              className='btn btn-sm btn-icon btn-light-primary'
              onClick={() => {
                setShowModalForm(true)
              }}
            >
              <i className='fa-solid fa-plus' style={{fontSize: '15px'}}></i>
            </button>
          )}
      </div>
      <div className='card-body' style={{height: '100px', overflowY: 'auto'}}>
        {loading ? (
          <div>Loading...</div>
        ) : (
          constraints.map((constraint) => (
            <ConstraintItem
              key={constraint.id}
              constraint={constraint}
              parsedData={
                selectedConstraint?.id !==
                TIMETABLE_SUBCATEGORIES.COURSE_ALLOCATION_TEACHER_SPECIFIC
                  ? parseConstraintData(constraint.data)
                  : constraint
              }
              onEdit={() => {
                setConstraintId(
                  selectedConstraint?.id !==
                    TIMETABLE_SUBCATEGORIES.COURSE_ALLOCATION_TEACHER_SPECIFIC
                    ? constraint.id
                    : '13'
                )
                setShowEditModal(true)
                setConstraintTobeEdited(
                  selectedConstraint?.id !==
                    TIMETABLE_SUBCATEGORIES.COURSE_ALLOCATION_TEACHER_SPECIFIC
                    ? {}
                    : constraint
                )
              }}
              onDelete={() => {
                Swal.fire({
                  title: intl.formatMessage({
                    id: 'SCHEDULE.TIMETABLE.CONSTRAINT_DELETE_CONFIRMATION_TITLE',
                  }),
                  text: intl.formatMessage({
                    id: 'SCHEDULE.TIMETABLE.CONSTRAINT_DELETE_CONFIRMATION_DESC',
                  }),
                  icon: 'warning',
                  showCancelButton: true,
                  confirmButtonText: intl.formatMessage({id: 'GENERAL.YES'}),
                  cancelButtonText: intl.formatMessage({id: 'GENERAL.NO'}),
                }).then((result) => {
                  if (result.isConfirmed) {
                    handleDeleteConstraint(constraint.id)
                  }
                })
              }}
              selectedConstraint={selectedConstraint}
              isDuplicate={duplicateConstraints.includes(constraint.id)}
            />
          ))
        )}
      </div>
      {/* Add Constraint Modal - Commented out for Course Allocation */}
      {selectedConstraint?.id !== TIMETABLE_SUBCATEGORIES.COURSE_ALLOCATION_TEACHER_SPECIFIC && (
        <Modal
          centered
          show={showModalForm}
          onHide={() => setShowModalForm(false)}
          backdrop='static'
          keyboard={false}
        >
          <Modal.Header closeButton>
            <Modal.Title>
              {intl.formatMessage({id: 'SCHEDULE.TIMETABLE.ADD_CONSTRAINT'})}
            </Modal.Title>
          </Modal.Header>
          <AddConstraint
            constraintType={selectedConstraint || {}}
            setShouldReloadForm={setShouldReloadForm}
            setDuplicateConstraints={setDuplicateConstraints}
            selectedLevelId={selectedLevelId}
            selectedDurationId={selectedDurationId}
          />
        </Modal>
      )}
      {/* Edit Constraint Modal - Commented out for Course Allocation */}
      {selectedConstraint?.id !== TIMETABLE_SUBCATEGORIES.COURSE_ALLOCATION_TEACHER_SPECIFIC && (
        <Modal
          centered
          show={showEditModal}
          onHide={() => setShowEditModal(false)}
          backdrop='static'
          keyboard={false}
        >
          <Modal.Header closeButton>
            <Modal.Title>
              {intl.formatMessage({id: 'SCHEDULE.TIMETABLE.EDIT_CONSTRAINT'})}
            </Modal.Title>
          </Modal.Header>
          {constraintId && (
            <Edit
              id={constraintId}
              subCategoryId={selectedConstraint?.id}
              allowed_values={selectedConstraint?.allowed_values}
              shouldReloadForm={setShouldReloadForm}
              editConstraint={constraintToBeEdited}
              level_id={selectedLevelId}
              duration_id={selectedDurationId}
            />
          )}
        </Modal>
      )}
    </div>
  )
}

export default ConstraintsList
