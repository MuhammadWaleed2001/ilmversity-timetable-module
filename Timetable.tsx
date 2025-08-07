import {SocketProvider} from 'common/components/SocketProvider'
import React, {useEffect, useState} from 'react'
import {Button, Modal} from 'react-bootstrap'
import {useIntl} from 'react-intl'
import {useDispatch, useSelector} from 'react-redux'
import {useNavigate} from 'react-router'
import {toast} from 'react-toastify'
import {RootState} from 'setup'
import {getTeacherList} from 'setup/redux/Actions/School/Teacher/teacher'
import {
  getTimetableCategories,
  validateTeacherAvailability,
} from 'setup/redux/Actions/Timetable/timetable'

import {KTSVG} from '_metronic/helpers'

import ConstraintCategory from './components/ConstraintCategoryCard'
import ConstraintSubcategories from './components/ConstraintSubCategories'
import ConstraintsList from './components/ConstraintsList'
import OverbookedTeachersModal from './components/OverbookedTeachersModal'
import ProgressChart from './components/ProgressChart'
import PromptGenerationModal from './components/PromptGenerationModal'
import StatusQueue from './components/StatusQueue'

type SelectedConstraint = {
  id: string
  text: string
}

interface Category {
  id: number
  name: string
  preference_count: number
}

interface TeacherMap {
  [key: number]: string
}

const Timetable: React.FC = () => {
  const [constraintCategory, setConstraintCategory] = useState<string>('')
  const [selectedConstraint, setSelectedConstraint] = useState<SelectedConstraint | null>(null)
  const [showSuccessModal, setShowSuccessModal] = useState(false)
  const [showProgressModal, setShowProgressModal] = useState(false)
  const [showPromptModal, setShowPromptModal] = useState(false)
  const [showStatusQueue, setShowStatusQueue] = useState(false)
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const [totalPreferences, setTotalPreferences] = useState<number>(0)
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const [categoriesLoading, setCategoriesLoading] = useState(false)
  const [timetableExists, setTimetableExists] = useState(false)
  const [isGenerating, setIsGenerating] = useState(false)
  const [timetableRequested, setTimetableRequested] = useState(false)
  const [selectedModel, setSelectedModel] = useState<number>(1)

  const [showOverbookedModal, setShowOverbookedModal] = useState(false)
  const [overbookedTeachers, setOverbookedTeachers] = useState<any[]>([])
  const [teacherNames, setTeacherNames] = useState<TeacherMap>({})

  // Temporarily hide buttons except "Request Timetable Generation"
  const showAllButtons = false

  const dispatch = useDispatch()
  const intl = useIntl()
  const navigate = useNavigate()

  // Get selected level and duration IDs from Redux
  const selectedLevelId = useSelector<RootState>((state) => state.mainReducer.selectedLevelId) as
    | number
    | null
  const selectedDurationId = useSelector<RootState>(
    (state) => state.mainReducer.selectedDurationId
  ) as number | null

  const constraintsUpdated = useSelector((state: any) => state.timetable?.constraintsUpdated || 0)

  const fetchTeacherNames = () => {
    const onSuccess = (res: any) => {
      const teacherMap: TeacherMap = {}
      res.result.data.forEach((teacher: any) => {
        teacherMap[teacher.id] =
          teacher.full_name || `${teacher.firstName || ''} ${teacher.lastName || ''}`.trim()
      })
      setTeacherNames(teacherMap)
    }
    const onFailure = (error: any) => {
      console.error('Failed to load teacher names:', error)
    }
    dispatch(getTeacherList({}, onSuccess, onFailure))
  }
  useEffect(() => {
    fetchTeacherNames()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const fetchTotalConstraints = () => {
    setCategoriesLoading(true)
    const onSuccess = (res: {result: Category[]}) => {
      if (res?.result) {
        const total = res.result.reduce(
          (sum, category) => sum + (category.preference_count || 0),
          0
        )
        setTotalPreferences(total)
      }
      setCategoriesLoading(false)
    }

    const onFailure = () => {
      toast.error(intl.formatMessage({id: 'GENERAL.SOMETHING_WENT_WRONG'}))
      setCategoriesLoading(false)
    }

    dispatch(
      getTimetableCategories(
        {
          level_id: selectedLevelId,
          duration_id: selectedDurationId,
        },
        onSuccess,
        onFailure
      )
    )
  }

  useEffect(() => {
    fetchTotalConstraints()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    if (constraintsUpdated > 0) {
      fetchTotalConstraints()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [constraintsUpdated])

  const checkTimetableExists = () => {
    // This function appears to be a placeholder/stub
    // TODO: Implement timetable existence check if needed
    setTimetableExists(false)
  }

  useEffect(() => {
    checkTimetableExists()
  }, [])

  const proceedWithGeneration = (model: number) => {
    setSelectedModel(model)
    setIsGenerating(true)
    setTimetableRequested(true)
    setShowStatusQueue(true)
  }

  const handleGenerate = () => {
    if (timetableRequested) {
      toast.error(intl.formatMessage({id: 'SCHEDULE.TIMETABLE.TIMETABLE_ALREADY_REQUESTED'}))
      return
    }
    const onSuccess = (res: any) => {
      const teacherSummaries = res?.result?.[0]?.teacherSummaries || []
      const overbooked = teacherSummaries.filter((t: any) => t.isOverbooked)
      setOverbookedTeachers(overbooked)
      setShowOverbookedModal(true)
    }

    const onFailure = (error: any) => {
      console.error('Teacher availability error:', error)
      toast.error('Failed to validate teacher availability: Check console for details.')
    }

    // Create payload with level_id and duration_id from Redux
    const payload = {
      level_id: selectedLevelId,
      duration_id: selectedDurationId,
    }

    dispatch(validateTeacherAvailability(payload, onSuccess, onFailure))
  }

  const handleGenerationComplete = (versionId?: number) => {
    setShowProgressModal(false)
    setIsGenerating(false)
    setTimetableRequested(false)
    toast.success(intl.formatMessage({id: 'SCHEDULE.TIMETABLE.GENERATION_COMPLETE'}))
    setTimetableExists(true)

    // Set flag to indicate we're going to timetable view
    sessionStorage.setItem('fromTimetableView', 'true')

    // Store version_id in sessionStorage so ViewTimetable can use it
    if (versionId) {
      sessionStorage.setItem('completedVersionId', versionId.toString())
    }

    // Navigate to view page - let ViewTimetable handle the API call
    navigate('/institute/schedule/timetable/view')
  }

  const handleViewTimetable = () => {
    if (isGenerating) {
      toast.warning(intl.formatMessage({id: 'SCHEDULE.TIMETABLE.GENERATION_IN_PROGRESS'}))
    } else if (timetableExists) {
      // Set flag to indicate we're going to timetable view
      sessionStorage.setItem('fromTimetableView', 'true')
      navigate('/institute/schedule/timetable/view')
    } else {
      toast.error(intl.formatMessage({id: 'SCHEDULE.TIMETABLE.NO_TIMETABLE_MSG'}))
    }
  }

  return (
    <div>
      <div className='d-flex justify-content-between align-items-center'></div>
      <div className='row g-5 g-xl-12'>
        <div className={'col-xl-4'}>
          <ConstraintCategory
            setConstraintCategory={setConstraintCategory}
            setSelectedConstraint={setSelectedConstraint}
            selectedLevelId={selectedLevelId}
            selectedDurationId={selectedDurationId}
          />
        </div>
        {constraintCategory && (
          <div className={'col-xl-4'}>
            <ConstraintSubcategories
              constraintCategory={constraintCategory}
              setSelectedConstraint={setSelectedConstraint}
              selectedConstraint={selectedConstraint}
              selectedLevelId={selectedLevelId}
              selectedDurationId={selectedDurationId}
            />
          </div>
        )}
        {selectedConstraint && (
          <div className={'col-xl-4'}>
            <ConstraintsList
              constraintCategory={constraintCategory}
              selectedConstraint={selectedConstraint}
              selectedLevelId={selectedLevelId}
              selectedDurationId={selectedDurationId}
            />
          </div>
        )}
      </div>
      <Button className='btn btn-sm btn-dark-primary me-3' onClick={handleGenerate}>
        {intl.formatMessage({id: 'SCHEDULE.TIMETABLE.REQUEST_TIMETABLE_GENERATION'})}
      </Button>
      {/* Temporarily hidden - View Timetable button */}
      {showAllButtons && timetableExists && (
        <Button className='btn btn-sm btn-dark-primary me-3' onClick={handleViewTimetable}>
          {intl.formatMessage({id: 'SCHEDULE.TIMETABLE.VIEW_TIMETABLE'})}
        </Button>
      )}
      {/* Temporarily hidden - Generate Prompt button */}
      {showAllButtons && import.meta.env.MODE !== 'production' && (
        <Button
          className='btn btn-sm btn-dark-primary me-3'
          onClick={() => setShowPromptModal(true)}
        >
          {intl.formatMessage({id: 'SCHEDULE.TIMETABLE.GENERATE_PROMPT'})}
        </Button>
      )}
      <SocketProvider>
        <ProgressChart
          show={showProgressModal}
          onHide={() => {}}
          onComplete={handleGenerationComplete}
        />
      </SocketProvider>
      <StatusQueue
        show={showStatusQueue}
        onHide={() => setShowStatusQueue(false)}
        setShowProgressModal={setShowProgressModal}
        selectedModel={selectedModel}
      />
      <PromptGenerationModal show={showPromptModal} onHide={() => setShowPromptModal(false)} />
      <OverbookedTeachersModal
        show={showOverbookedModal}
        onHide={() => setShowOverbookedModal(false)}
        overbookedTeachers={overbookedTeachers}
        teacherNames={teacherNames}
        onProceed={proceedWithGeneration}
        loading={isGenerating}
      />
      <Modal
        centered
        show={showSuccessModal}
        onHide={() => setShowSuccessModal(false)}
        backdrop='static'
        keyboard={false}
      >
        <Modal.Header closeButton />
        <Modal.Body style={{textAlign: 'center'}}>
          <KTSVG
            path='/media/icons/duotune/general/gen037.svg'
            className='svg-icon-5x svg-icon-success'
          />
          <p style={{fontWeight: 'bold', fontSize: '14px', marginTop: '20px'}}>
            {intl.formatMessage({id: 'SCHEDULE.TIMETABLE.GENERATE_REQUEST_SUCCESS_MSG'})}
          </p>
          <p style={{fontWeight: 'normal', fontSize: '12px'}}>
            {intl.formatMessage({id: 'SCHEDULE.TIMETABLE.GENERATE_REQUEST_SUCCESS_DESC'})}
          </p>
        </Modal.Body>
        <Modal.Footer>
          <Button variant='secondary' onClick={() => setShowSuccessModal(false)}>
            {intl.formatMessage({id: 'GENERAL.OK'})}
          </Button>
        </Modal.Footer>
      </Modal>
    </div>
  )
}

export default Timetable
