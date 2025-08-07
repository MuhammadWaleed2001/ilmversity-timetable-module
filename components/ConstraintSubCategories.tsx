import React, {FC, useCallback, useEffect, useState} from 'react'
import {useIntl} from 'react-intl'
import {useDispatch} from 'react-redux'
import {useNavigate} from 'react-router'
import {getClasses} from 'setup/redux/Actions/Class/class'
import {getScheduleDailyClasses} from 'setup/redux/Actions/School/Schedule/schedule'
import {getTeacherList} from 'setup/redux/Actions/School/Teacher/teacher'
import {getSubjects} from 'setup/redux/Actions/Subject/subject'
import {
  getAllConstraints,
  getTimetableSubCategoriesByID,
} from 'setup/redux/Actions/Timetable/timetable'

interface ConstraintSubcategoriesProps {
  constraintCategory: any
  setSelectedConstraint: any
  selectedConstraint: any
  selectedLevelId: number | null
  selectedDurationId: number | null
}

const ConstraintSubcategories: FC<ConstraintSubcategoriesProps> = ({
  constraintCategory,
  setSelectedConstraint,
  selectedConstraint,
  selectedLevelId,
  selectedDurationId,
}) => {
  const intl = useIntl()
  const dispatch = useDispatch()
  const navigate = useNavigate()
  const [categories, setCategories] = useState<any>([])
  const [loading, setLoading] = useState(false)
  const [navigating, setNavigating] = useState(false)
  const [teacherCount, setTeacherCount] = useState(0)
  const [venueCount, setVenueCount] = useState(0)
  const [classCount, setClassCount] = useState(0)
  const [subjectCount, setSubjectCount] = useState(0)

  const loadTeacherCount = useCallback(() => {
    const onSuccess = (res: any) => {
      setTeacherCount(res.result?.data?.length || 0)
    }
    const onFailure = () => {
      setTeacherCount(0)
    }
    dispatch(getTeacherList({}, onSuccess, onFailure))
  }, [dispatch])

  const loadVenueCount = useCallback(() => {
    const onSuccess = (res: any) => {
      setVenueCount(res.result?.data?.length || 0)
    }
    const onFailure = () => {
      setVenueCount(0)
    }
    dispatch(getScheduleDailyClasses({}, onSuccess, onFailure))
  }, [dispatch])

  const loadClassCount = useCallback(() => {
    const onSuccess = (res: any) => {
      setClassCount(res.result?.data?.length || 0)
    }
    const onFailure = () => {
      setClassCount(0)
    }
    dispatch(getClasses({}, onSuccess, onFailure))
  }, [dispatch])

  const loadSubjectCount = useCallback(() => {
    const onSuccess = (res: any) => {
      setSubjectCount(res.result?.data?.length || 0)
    }
    const onFailure = () => {
      setSubjectCount(0)
    }
    dispatch(getSubjects({}, onSuccess, onFailure))
  }, [dispatch])

  const loadCategories = useCallback(() => {
    setLoading(true)
    const onSuccess = (res: any) => {
      let fetchedCategories = Array.isArray(res.result?.data) ? res.result.data : []

      // Add default Venue List subcategory if the category is Venue
      if (constraintCategory?.label === 'Venues') {
        const venueListSubcategory = {
          id: 'venue_list',
          name: 'Venue List',
          preference_count: venueCount,
        }
        fetchedCategories = [venueListSubcategory, ...fetchedCategories]
      }

      // Add default Teacher List subcategory if the category is Teacher
      if (constraintCategory?.label === 'Teachers') {
        const teacherListSubcategory = {
          id: 'teacher_list',
          name: 'Teacher List',
          preference_count: teacherCount,
        }
        fetchedCategories = [teacherListSubcategory, ...fetchedCategories]
      }

      // Add default Class List subcategory if the category is Class
      if (constraintCategory?.label === 'Classes') {
        const classListSubcategory = {
          id: 'class_list',
          name: 'Class List',
          preference_count: classCount,
        }
        fetchedCategories = [classListSubcategory, ...fetchedCategories]
      }

      // Add default Subject List subcategory if the category is Subject
      if (constraintCategory?.label === 'Subjects') {
        const subjectListSubcategory = {
          id: 'subject_list',
          name: 'Subject List',
          preference_count: subjectCount,
        }
        fetchedCategories = [subjectListSubcategory, ...fetchedCategories]
      }

      setCategories(fetchedCategories)
      setLoading(false)
    }
    const onFailure = () => {
      setLoading(false)
    }
    dispatch(
      getTimetableSubCategoriesByID(
        {
          categoryId: constraintCategory?.id,
          level_id: selectedLevelId,
          duration_id: selectedDurationId,
        },
        onSuccess,
        onFailure
      )
    )
  }, [
    constraintCategory,
    dispatch,
    teacherCount,
    venueCount,
    classCount,
    subjectCount,
    selectedLevelId,
    selectedDurationId,
  ])

  useEffect(() => {
    if (constraintCategory?.label === 'Teachers') {
      loadTeacherCount()
    } else if (constraintCategory?.label === 'Venues') {
      loadVenueCount()
    } else if (constraintCategory?.label === 'Classes') {
      loadClassCount()
    } else if (constraintCategory?.label === 'Subjects') {
      loadSubjectCount()
    }
  }, [constraintCategory, loadTeacherCount, loadVenueCount, loadClassCount, loadSubjectCount])

  useEffect(() => {
    if (constraintCategory) loadCategories()
  }, [constraintCategory, loadCategories])

  const handleConstraintSelect = useCallback(
    (constraint: any) => {
      if (constraint.id === 'venue_list') {
        setNavigating(true)
        navigate('/institute/schedule/daily/class', {
          state: {from: '/institute/schedule/timetable/constraints'},
        })
        return
      }

      // Handle Teacher List navigation
      if (constraint.id === 'teacher_list') {
        setNavigating(true)
        navigate('/institute/teacher', {
          state: {from: '/institute/schedule/timetable/constraints'},
        })
        return
      }

      // Handle Class List navigation
      if (constraint.id === 'class_list') {
        setNavigating(true)
        navigate('/institute/classes', {
          state: {from: '/institute/schedule/timetable/constraints'},
        })
        return
      }

      // Handle Subject List navigation
      if (constraint.id === 'subject_list') {
        setNavigating(true)
        navigate('/institute/subjects', {
          state: {from: '/institute/schedule/timetable/constraints'},
        })
        return
      }

      setSelectedConstraint(constraint)
      dispatch(
        getAllConstraints({
          categoryId: constraintCategory?.id,
          subCategoryId: constraint?.id,
          level_id: selectedLevelId,
          duration_id: selectedDurationId,
        })
      )
    },
    [
      constraintCategory,
      dispatch,
      setSelectedConstraint,
      navigate,
      selectedLevelId,
      selectedDurationId,
    ]
  )

  if (loading || navigating) return <div> {intl.formatMessage({id: 'SCHEDULE.LOADING'})}</div>

  return (
    <div className='card card-xl-stretch mb-5 mb-xl-8'>
      <div className='card-header border-0 pt-5'>
        <h3 className='card-title fw-bold text-gray-900'>
          <span className='card-label fw-bolder text-dark'>
            {intl.formatMessage({id: 'SCHEDULE.TIMETABLE.SUB_CATEGORY'})}
          </span>
        </h3>
      </div>
      <div className='card-body' style={{height: '100px', overflowY: 'auto'}}>
        {categories.map((constraint: any) => {
          const isSelected = selectedConstraint?.id === constraint?.id
          return (
            <div
              key={constraint.id}
              className={`d-flex flex-stack align-items-center mb-8 p-2 rounded  ${
                isSelected ? 'bg-light-danger' : ''
              }`}
              onClick={() => handleConstraintSelect(constraint)}
              style={{cursor: 'pointer'}}
            >
              <div className='symbol symbol-50px btn me-5 btn-light-danger btn-icon'>
                <i className='fa-solid fa-layer-group' style={{fontSize: '18px'}}></i>
              </div>

              <div className='flex-grow-1'>
                <p className='text-gray-800 text-hover-primary fw-bold fs-6'>{constraint.name}</p>
              </div>
              <span className='badge badge-light-danger text-danger fs-8 fw-bold mx-4'>
                +{constraint.preference_count}
              </span>
            </div>
          )
        })}
      </div>
    </div>
  )
}

export default ConstraintSubcategories
