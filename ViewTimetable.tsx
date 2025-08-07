import Spinner from 'common/components/Spinner'
import React, {useEffect, useRef, useState} from 'react'
import {Button, Col, Collapse, Container, Row} from 'react-bootstrap'
import {useIntl} from 'react-intl'
import {useDispatch, useSelector} from 'react-redux'
import {useNavigate} from 'react-router'
import {useReactToPrint} from 'react-to-print'
import {toast} from 'react-toastify'
import {RootState} from 'setup'
import {getClasses} from 'setup/redux/Actions/Class/class'
import {getTeacherList} from 'setup/redux/Actions/School/Teacher/teacher'
import {
  deleteTimetable,
  generateTimetable,
  validateTimetableV2,
} from 'setup/redux/Actions/Timetable/timetable'
import Swal from 'sweetalert2'

import EditEventModal from './components/EditEventModal'
import {Filters} from './components/Filters'
import {PopoverDetails} from './components/PopoverDetails'
import {SchedulingGrid} from './components/SchedulingGrid'
import TimetableReport from './components/TimetableReport'

// Define interfaces for the constraint data structure
export interface FailedItem {
  schedule_id?: number
  teacher_id?: number
  day?: string | number
  schedule_start?: string
  schedule_end?: string
  start_time?: string
  end_time?: string
  subjectId?: number
  classId?: number
  categoryName: string
  subcategoryName: string
  constraint?: Record<string, any>
  type?: string
  [key: string]: any
}

interface Constraint {
  day?: number
  startTime?: string
  endTime?: string
  teacherId?: number
  failed: Array<Record<string, any>>
  [key: string]: any
}

interface Subcategory {
  id: number
  name: string
  pass: number
  total: number
  constraint: Constraint[]
  subjectFailed?: Array<Record<string, any>>
  [key: string]: any
}

interface Category {
  id: number
  name: string
  subcategories: Subcategory[]
  [key: string]: any
}

interface CategoryWrapper {
  category: Category
  [key: string]: any
}

interface ReportData {
  message?: CategoryWrapper[]
  [key: string]: any
}

// Define interface for timetable event
interface TimetableEvent {
  id: number
  startTime: string
  endTime: string
  day: string | number
  teacher_id?: number
  teacherName?: string
  subjectId?: number
  subjectName?: string
  classId?: number
  className?: string
  roomId?: number
  roomName?: string
  [key: string]: any
}

const ViewTimetable: React.FC = () => {
  const intl = useIntl()
  const navigate = useNavigate()
  const dispatch = useDispatch()
  const gridContainerRef = useRef<HTMLDivElement>(null)

  // Get selected IDs from Redux
  const selectedVersionId = useSelector<RootState>(
    (state) => state.mainReducer.selectedVersionId
  ) as number | null
  const selectedLevelId = useSelector<RootState>((state) => state.mainReducer.selectedLevelId) as
    | number
    | null
  const selectedDurationId = useSelector<RootState>(
    (state) => state.mainReducer.selectedDurationId
  ) as number | null

  const [timetable, setTimeTable] = useState<TimetableEvent[]>([])
  const [loading, setLoading] = useState(false)
  const [popoverInfo, setPopoverInfo]: any = useState(null)
  const [showFilters, setShowFilters] = useState(false)
  const [editMode, setEditMode] = useState(false)
  const [editModeLoading, setEditModeLoading] = useState(false)
  const [count, setCount] = useState(0)
  const [showReportModal, setShowReportModal] = useState(false)
  const [reportLoading, setReportLoading] = useState(false)
  const [saveLoading, setSaveLoading] = useState(false)
  const [showEditModal, setShowEditModal] = useState(false)
  const [currentEvent, setCurrentEvent] = useState<TimetableEvent | null>(null)
  const [reportData, setReportData] = useState<ReportData | null>(null)
  const [failedConstraints, setFailedConstraints] = useState<FailedItem[]>([])
  //const [deleteLoading, setDeleteLoading] = useState(false)
  //const [pendingChangesLoading, setPendingChangesLoading] = useState(false)
  const [filtersLoading, setFiltersLoading] = useState(false)
  const [teachers, setTeachers] = useState<any[]>([])
  const [classes, setClasses] = useState<any[]>([])
  const [currentVersionId, setCurrentVersionId] = useState<number | null>(null)

  const [filters, setFilters] = useState({
    rows: 'day',
    subRows: 'roomId',
    columns: 'timeSlot',
    showIntervals: true,
    selectedTeacher: '',
    selectedClass: '',
  })

  // Get selected teacher name for PDF title
  const getSelectedTeacherName = () => {
    if (filters.selectedTeacher && teachers.length > 0) {
      const selectedTeacher = teachers.find(
        (t) => t.value.toString() === filters.selectedTeacher.toString()
      )
      return selectedTeacher ? selectedTeacher.label : ''
    }
    return ''
  }

  // Get selected class name for PDF title
  const getSelectedClassName = () => {
    if (filters.selectedClass && classes.length > 0) {
      const selectedClass = classes.find(
        (c) => c.value.toString() === filters.selectedClass.toString()
      )
      return selectedClass ? selectedClass.label : ''
    }
    return ''
  }

  // Generate document title with teacher or class name
  const generateDocumentTitle = () => {
    const teacherName = getSelectedTeacherName()
    const className = getSelectedClassName()

    if (teacherName && className) {
      return `Timetable - ${teacherName} - ${className}`
    } else if (teacherName) {
      return `Timetable - ${teacherName}`
    } else if (className) {
      return `Timetable - ${className}`
    }
    return 'Timetable'
  }

  const documentTitle = generateDocumentTitle()

  const printRef = useRef<HTMLDivElement>(null)
  const reactToPrintFn = useReactToPrint({
    contentRef: printRef,
    documentTitle: documentTitle,
  })

  // Setup scroll handling
  useEffect(() => {
    const currentGridRef = gridContainerRef.current

    const handleWheel = (e: WheelEvent) => {
      if (!currentGridRef) return

      // Check if the grid is in viewport
      const rect = currentGridRef.getBoundingClientRect()
      const isInView =
        rect.top < window.innerHeight &&
        rect.bottom > 0 &&
        rect.left < window.innerWidth &&
        rect.right > 0

      // Check if the grid is near the top of viewport (within 150px)
      const isNearTopOfViewport = rect.top <= 150

      if (isInView && isNearTopOfViewport) {
        const gridContainer = currentGridRef.querySelector('div[style*="overflow"]') as HTMLElement
        if (!gridContainer) return

        const contentScrollHeight = gridContainer.scrollHeight
        const contentClientHeight = gridContainer.clientHeight
        const contentScrollTop = gridContainer.scrollTop

        // Determine if scrollable content is at its limit
        const isAtTop = contentScrollTop === 0
        const isAtBottom = contentScrollTop + contentClientHeight >= contentScrollHeight - 1

        // If scrolling down and not at the bottom of content, or
        // if scrolling up and not at the top of content
        if ((e.deltaY > 0 && !isAtBottom) || (e.deltaY < 0 && !isAtTop)) {
          e.preventDefault()
          gridContainer.scrollTop += e.deltaY

          // Add visual feedback class
          gridContainer.classList.add('grid-scrolling')

          // Remove the class after a short delay
          clearTimeout(gridContainer.dataset.scrollTimeout as any)
          gridContainer.dataset.scrollTimeout = setTimeout(() => {
            gridContainer.classList.remove('grid-scrolling')
          }, 800) as any

          return false
        }
      }
    }

    // Setup touch event variables
    let touchStartY = 0
    let gridContainerElement: HTMLElement | null = null

    const handleTouchStart = (e: TouchEvent) => {
      if (!currentGridRef) return

      gridContainerElement = currentGridRef.querySelector('div[style*="overflow"]') as HTMLElement
      if (!gridContainerElement) return

      touchStartY = e.touches[0].clientY
    }

    const handleTouchMove = (e: TouchEvent) => {
      if (!currentGridRef || !gridContainerElement) return

      // Check if the grid is in viewport
      const rect = currentGridRef.getBoundingClientRect()
      // Check if grid is near top of viewport (with a larger threshold)
      const isNearTopOfViewport = rect.top <= 150

      const isInView =
        rect.top < window.innerHeight &&
        rect.bottom > 0 &&
        rect.left < window.innerWidth &&
        rect.right > 0

      if (!isInView || !isNearTopOfViewport) return

      const touchY = e.touches[0].clientY
      const diff = touchStartY - touchY

      const contentScrollHeight = gridContainerElement.scrollHeight
      const contentClientHeight = gridContainerElement.clientHeight
      const contentScrollTop = gridContainerElement.scrollTop

      // Determine if scrollable content is at its limit
      const isAtTop = contentScrollTop <= 0
      const isAtBottom = contentScrollTop + contentClientHeight >= contentScrollHeight - 1

      // If scrolling down and not at content bottom
      if (diff > 0 && !isAtBottom) {
        // Prevent the default scroll and handle in the div
        e.preventDefault()
        gridContainerElement.scrollTop += diff * 0.5

        // Add visual feedback class
        gridContainerElement.classList.add('grid-scrolling')

        // Remove the class after a short delay
        clearTimeout(gridContainerElement.dataset.scrollTimeout as any)
        gridContainerElement.dataset.scrollTimeout = setTimeout(() => {
          if (gridContainerElement) {
            gridContainerElement.classList.remove('grid-scrolling')
          }
        }, 800) as any
      }
      // If scrolling up and not at content top
      else if (diff < 0 && !isAtTop) {
        e.preventDefault()
        gridContainerElement.scrollTop += diff * 0.5

        // Add visual feedback class
        gridContainerElement.classList.add('grid-scrolling')

        // Remove the class after a short delay
        clearTimeout(gridContainerElement.dataset.scrollTimeout as any)
        gridContainerElement.dataset.scrollTimeout = setTimeout(() => {
          if (gridContainerElement) {
            gridContainerElement.classList.remove('grid-scrolling')
          }
        }, 800) as any
      }
      // If at content top and scrolling up, let the page scroll
      // Or if at content bottom and scrolling down, let the page scroll

      touchStartY = touchY
    }

    // Function to handle the scroll event (for animation)
    const handleScroll = (e: Event) => {
      const target = e.target as HTMLElement

      // Add visual feedback class
      target.classList.add('grid-scrolling')

      // Remove the class after a short delay
      clearTimeout(target.dataset.scrollTimeout as any)
      target.dataset.scrollTimeout = setTimeout(() => {
        target.classList.remove('grid-scrolling')
      }, 800) as any
    }

    window.addEventListener('wheel', handleWheel, {passive: false})

    // Add touch event listeners
    if (currentGridRef) {
      currentGridRef.addEventListener('touchstart', handleTouchStart, {passive: false})
      currentGridRef.addEventListener('touchmove', handleTouchMove, {passive: false})

      // Add scroll event listener for animation
      const gridContainer = currentGridRef.querySelector('div[style*="overflow"]') as HTMLElement
      if (gridContainer) {
        gridContainer.addEventListener('scroll', handleScroll, {passive: true})
      }
    }

    return () => {
      window.removeEventListener('wheel', handleWheel)

      // Remove touch event listeners
      if (currentGridRef) {
        currentGridRef.removeEventListener('touchstart', handleTouchStart)
        currentGridRef.removeEventListener('touchmove', handleTouchMove)

        // Remove scroll event listener
        const gridContainer = currentGridRef.querySelector('div[style*="overflow"]') as HTMLElement
        if (gridContainer) {
          gridContainer.removeEventListener('scroll', handleScroll)
        }
      }
    }
  }, [timetable])

  // Setup effect to track when grid container is available
  useEffect(() => {
    // This effect ensures the scroll handlers are properly attached
    // after the component is fully rendered and refs are available
    if (gridContainerRef.current) {
      const gridContainer = gridContainerRef.current.querySelector(
        'div[style*="overflow"]'
      ) as HTMLElement
      if (gridContainer) {
        // You can add debug logging here if needed
        // console.log('Grid container available, scroll handlers ready');
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gridContainerRef.current])

  const loadTimetable = () => {
    setLoading(true)

    const onSuccess = (res: any) => {
      // Flatten timetable object if needed
      let timetableArr = []
      if (
        res.result?.data &&
        typeof res.result.data === 'object' &&
        !Array.isArray(res.result.data)
      ) {
        timetableArr = Object.values(res.result.data).flat()
      } else if (Array.isArray(res.result?.data)) {
        timetableArr = res.result.data
      }
      setTimeTable(timetableArr)
      setCount(res?.result?.count || timetableArr.length || 0)
      setLoading(false)

      // Store the current version ID for later use (don't clear it immediately)
      const completedVersionId = sessionStorage.getItem('completedVersionId')
      if (completedVersionId) {
        setCurrentVersionId(parseInt(completedVersionId))
      } else if (selectedVersionId) {
        setCurrentVersionId(selectedVersionId)
      }
    }

    const onFailure = () => {
      setLoading(false)
      // Don't clear completedVersionId on failure either
    }

    const payload: any = {}

    if (filters.selectedTeacher) {
      payload.teacherId = filters.selectedTeacher
    }

    if (filters.selectedClass) {
      payload.classId = filters.selectedClass
    }

    // Check for completed version ID from timetable generation
    const completedVersionId = sessionStorage.getItem('completedVersionId')
    if (completedVersionId) {
      payload.version_id = parseInt(completedVersionId)
    } else if (selectedVersionId) {
      payload.version_id = selectedVersionId
    }

    dispatch(generateTimetable(payload, onSuccess, onFailure))
  }

  useEffect(() => {
    loadTimetable()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filters.selectedTeacher, filters.selectedClass])

  // Load timetable on component mount (for page refresh scenarios)
  useEffect(() => {
    // Only load if we don't have timetable data and no filters are applied
    if (timetable.length === 0 && !filters.selectedTeacher && !filters.selectedClass) {
      loadTimetable()
    }

    // Cleanup function to clear completedVersionId when component unmounts
    return () => {
      // Use a timeout to distinguish between refresh and navigation
      setTimeout(() => {
        // Clear when navigating away (but keep for a short time in case of refresh)
        const isStillOnPage = window.location.pathname.includes('/timetable/view')
        if (!isStillOnPage) {
          sessionStorage.removeItem('completedVersionId')
        }
      }, 100)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const handleOpenEventDetails = (event: TimetableEvent, anchorElement: any) => {
    if (editMode) {
      // In edit mode, open edit modal directly
      setCurrentEvent(event)
      setShowEditModal(true)
    } else {
      // In view mode, open popover details
      setPopoverInfo({event, anchorElement})
    }
  }

  const handleClosePopover = () => {
    setPopoverInfo(null)
  }

  const handleEditModalClose = () => {
    setShowEditModal(false)
    setCurrentEvent(null)
  }

  const handleEventEdited = (updatedEvent: TimetableEvent) => {
    // Instead of immediately making an API call, add to pending changes buffer
    const tempId = `temp_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`

    // Get reference to the SchedulingGrid component to access its state
    const schedulingGridRef = document.querySelector('.scheduling-grid-component')

    // Find the pendingChanges setPendingChanges in the component
    if (schedulingGridRef && (schedulingGridRef as any).__pendingChanges) {
      const {pendingChanges, setPendingChanges} = (schedulingGridRef as any).__pendingChanges

      // Store the original event data
      const previousEvent = currentEvent ? {...currentEvent} : null

      // Add to pending changes buffer with both previous and updated data
      setPendingChanges([
        ...pendingChanges,
        {
          tempId,
          changeType: 'update',
          previousEvent: previousEvent,
          event: updatedEvent,
        },
      ])

      // Close modals
      handleClosePopover()
      handleEditModalClose()
      toast.success('Event update added to pending changes')
    } else {
      // Fallback to direct API call if can't access buffer
      const onSuccess = () => {
        // Close either popover or edit modal
        handleClosePopover()
        handleEditModalClose()
        toast.success('Event updated successfully!')
      }

      const onFailure = (err: any) => {
        toast.error(err?.message || intl.formatMessage({id: 'GENERAL.SOMETHING_WENT_WRONG'}))
      }

      // Call the API to update the event
      const payload = {
        ...updatedEvent,
        ...(selectedVersionId && {version_id: selectedVersionId}),
      }
      dispatch(generateTimetable(payload, onSuccess, onFailure))
    }
  }

  // Helper function to extract failed constraints from report data
  const extractFailedConstraints = (res: any): FailedItem[] => {
    const failedItems: FailedItem[] = []

    // If API raw response (has message property)
    if (res && res.message && Array.isArray(res.message)) {
      res.message.forEach((item: CategoryWrapper) => {
        if (item.category && Array.isArray(item.category.subcategories)) {
          item.category.subcategories.forEach((sub: Subcategory) => {
            if (Array.isArray(sub.constraint)) {
              sub.constraint.forEach((constraint: Constraint) => {
                if (Array.isArray(constraint.failed) && constraint.failed.length > 0) {
                  constraint.failed.forEach((failure: Record<string, any>) => {
                    failedItems.push({
                      ...failure,
                      categoryName: item.category.name,
                      subcategoryName: sub.name,
                      constraint: {...constraint},
                    })
                  })
                }
              })
            }
            if (
              sub.name === 'Course Allocation' &&
              Array.isArray(sub.subjectFailed) &&
              sub.subjectFailed.length > 0
            ) {
              sub.subjectFailed.forEach((failure: Record<string, any>) => {
                failedItems.push({
                  ...failure,
                  categoryName: item.category.name,
                  subcategoryName: sub.name,
                  type: 'subjectFailed',
                })
              })
            }
          })
        }
      })
    }
    // If transformed array (TimetableReport cache)
    else if (Array.isArray(res)) {
      res.forEach((category: any) => {
        if (Array.isArray(category.constraints)) {
          category.constraints.forEach((constraint: any) => {
            // Direct failed array
            if (Array.isArray(constraint.failed) && constraint.failed.length > 0) {
              constraint.failed.forEach((failure: any) => {
                failedItems.push({
                  ...failure,
                  categoryName: category.category,
                  subcategoryName: constraint.name,
                  // constraint: { ...constraint }, // optional
                })
              })
            }
          })
        }
      })
    }

    return failedItems
  }

  const handleViewReport = () => {
    // 1. Check localStorage cache first
    const CACHE_KEY = 'timetableReportCache'
    const CACHE_EXPIRY_MINUTES = 10
    try {
      const cached = localStorage.getItem(CACHE_KEY)
      if (cached) {
        const {data, timestamp} = JSON.parse(cached)
        if (data && timestamp && Date.now() - timestamp < CACHE_EXPIRY_MINUTES * 60 * 1000) {
          setReportData(data)
          setFailedConstraints(extractFailedConstraints(data))
          setShowReportModal(true)
          setReportLoading(false)
          return // <-- Don't call API if cache is valid!
        }
      }
    } catch {
      // Ignore cache errors, fallback to API
    }

    // 2. If no cache, call API as before
    setReportLoading(true)
    setReportData(null)
    setFailedConstraints([])

    // Get version ID using the same logic as loadTimetable
    const completedVersionId = sessionStorage.getItem('completedVersionId')
    let versionIdToUse = null

    if (completedVersionId) {
      versionIdToUse = parseInt(completedVersionId)
    } else if (currentVersionId) {
      versionIdToUse = currentVersionId
    } else if (selectedVersionId) {
      versionIdToUse = selectedVersionId
    }

    const payload = {
      validateOnly: true,
      ...(selectedLevelId && {level_id: selectedLevelId}),
      ...(selectedDurationId && {duration_id: selectedDurationId}),
      ...(versionIdToUse && {version_id: versionIdToUse}),
    }

    const onSuccess = (res: ReportData) => {
      setReportData(res)
      setFailedConstraints(extractFailedConstraints(res))
      setShowReportModal(true)
      setReportLoading(false)
    }

    const onFailure = (err: any) => {
      toast.error(err?.message || intl.formatMessage({id: 'GENERAL.SOMETHING_WENT_WRONG'}))
      setReportLoading(false)
    }

    dispatch(validateTimetableV2(payload, onSuccess, onFailure))
  }

  const handleDeleteTimetable = () => {
    Swal.fire({
      title: intl.formatMessage({id: 'SCHEDULE.TIMETABLE.CONFIRM_DELETION_TITLE'}),
      text: intl.formatMessage({id: 'SCHEDULE.TIMETABLE.CONFIRM_DELETION_MESSAGE'}),
      icon: 'question',
      showCancelButton: true,
      cancelButtonText: intl.formatMessage({id: 'GENERAL.NO'}),
      confirmButtonText: intl.formatMessage({id: 'GENERAL.YES'}),
    }).then((result) => {
      if (result.isConfirmed) {
        Swal.fire({
          title: intl.formatMessage({id: 'GENERAL.DELETING'}),
          allowOutsideClick: false,
          didOpen: () => {
            Swal.showLoading()
          },
        })
        //setDeleteLoading(true)
        const onSuccess = () => {
          navigate('/institute/schedule/timetable')
          toast.success(intl.$t({id: 'SCHEDULE.TIMETABLE.DELETE_SUCCESS_MSG'}))
          //setDeleteLoading(false)
          Swal.close()
        }
        const onFailure = () => {
          toast.error(intl.$t({id: 'SCHEDULE.TIMETABLE.DELETE_ERROR_MSG'}))
          //setDeleteLoading(false)
          Swal.close()
        }
        dispatch(deleteTimetable(onSuccess, onFailure))
      }
    })
  }

  const handleSaveChanges = () => {
    Swal.fire({
      title: intl.formatMessage({id: 'SCHEDULE.TIMETABLE.CONFIRM_SAVE_TITLE'}),
      text: intl.formatMessage({id: 'SCHEDULE.TIMETABLE.CONFIRM_SAVE_MESSAGE'}),
      icon: 'question',
      showCancelButton: true,
      cancelButtonText: intl.formatMessage({id: 'GENERAL.NO'}),
      confirmButtonText: intl.formatMessage({id: 'GENERAL.YES'}),
    }).then((result) => {
      if (result.isConfirmed) {
        Swal.fire({
          title: intl.formatMessage({id: 'GENERAL.SAVING'}),
          allowOutsideClick: false,
          didOpen: () => {
            Swal.showLoading()
          },
        })
        setSaveLoading(true)

        const onSuccess = () => {
          toast.success('Changes saved successfully!')
          setSaveLoading(false)
          setEditMode(false) // Turn off edit mode after saving
          // Add toast message for edit mode being disabled
          toast.info('Edit Mode disabled. Timetable is now in view-only mode.', {
            position: 'top-right',
            autoClose: 2000,
            hideProgressBar: true,
            closeOnClick: true,
            pauseOnHover: true,
            draggable: true,
          })
          Swal.close()
        }

        const onFailure = (err: any) => {
          setSaveLoading(false)
          toast.error(err?.message || intl.formatMessage({id: 'GENERAL.SOMETHING_WENT_WRONG'}))
          Swal.close()
        }

        // Save the changes - using generateTimetable with a save flag
        const savePayload = {
          save: true,
          ...(selectedVersionId && {version_id: selectedVersionId}),
        }
        dispatch(generateTimetable(savePayload, onSuccess, onFailure))
      }
    })
  }

  // Load teachers for name lookup
  useEffect(() => {
    const loadTeachers = () => {
      const onSuccess = (res: any) => {
        setTeachers(
          res.result.data.map((teacher: any) => ({
            label:
              teacher.full_name || `${teacher.firstName || ''} ${teacher.lastName || ''}`.trim(),
            value: teacher.id,
          }))
        )
      }
      const onFailure = () => {
        console.log('Failed to load teachers')
      }
      dispatch(getTeacherList({}, onSuccess, onFailure))
    }
    loadTeachers()
  }, [dispatch])

  // Load classes for name lookup
  useEffect(() => {
    const loadClasses = () => {
      const onSuccess = (res: any) => {
        setClasses(
          res.result.data.map((cls: any) => ({
            label: cls.name || cls.class_name,
            value: cls.id,
          }))
        )
      }
      const onFailure = () => {
        console.log('Failed to load classes')
      }
      dispatch(getClasses({}, onSuccess, onFailure))
    }
    loadClasses()
  }, [dispatch])

  if (loading) {
    return (
      <div
        className='w-100 h-100 d-flex justify-content-center align-items-center flex-column'
        style={{minHeight: '400px'}}
      >
        <h3 className='mb-4 text-gray-900 fw-bold'>
          {intl.formatMessage({id: 'SCHEDULE.TIMETABLE.LOADING_MSG'})}
        </h3>
        <Spinner type='grow' size='lg' color='primary' style={{width: '4rem', height: '4rem'}} />
      </div>
    )
  }

  if (!loading && !timetable.length && !filters.selectedTeacher && !filters.selectedClass) {
    return <p>{intl.formatMessage({id: 'SCHEDULE.TIMETABLE.NO_TIMETABLE_MSG'})}</p>
  }

  return (
    <Container fluid style={{padding: '20px'}} className='card card-xl-stretch mb-xl-8'>
      {/* Header Row */}
      <Row className='mb-3 d-flex align-items-center'>
        <Col
          className='d-flex align-items-center'
          style={{gap: '10px', flexWrap: 'nowrap', overflowX: 'auto'}}
        >
          <Button
            variant='light-secondary'
            size='sm'
            onClick={() => {
              // Clear the completedVersionId when navigating back
              sessionStorage.removeItem('completedVersionId')
              // Set flag to indicate we're coming back from timetable view
              sessionStorage.setItem('fromTimetableView', 'true')
              navigate('/institute/schedule/timetable')
            }}
            className='d-flex align-items-center justify-content-center me-2'
            style={{
              width: '80px',
              height: '36px',
              borderRadius: '6px',
              transition: 'all 0.2s ease-in-out',
            }}
            title='Back to Constraints'
          >
            <i className='fas fa-arrow-left' style={{fontSize: '14px', marginRight: '5px'}}></i>
            {intl.formatMessage({id: 'GENERAL.BACK'})}
          </Button>
          <h4 className='mb-0'>Timetable</h4>
          <div className='d-inline-block bg-light-warning rounded border-warning border border-dashed p-2 ms-3'>
            <h4 className='text-gray-900 fw-bold mb-0'>Scheduled Slots: {count}</h4>
          </div>
          <div
            className='d-flex align-items-center ms-auto'
            style={{gap: '10px', flexWrap: 'nowrap'}}
          >
            <div className='form-check form-switch form-check-custom form-check-solid'>
              <input
                className='form-check-input'
                type='checkbox'
                id='editModeSwitch'
                checked={editMode}
                onChange={() => {
                  setEditModeLoading(true)
                  // Add a small delay to simulate loading and show the spinner
                  setTimeout(() => {
                    setEditMode(!editMode)
                    setEditModeLoading(false)
                    // Show toast based on new edit mode state
                    if (!editMode) {
                      toast.success('Edit Mode enabled. You can now modify the timetable.', {
                        position: 'top-right',
                        autoClose: 2000,
                        hideProgressBar: true,
                        closeOnClick: true,
                        pauseOnHover: true,
                        draggable: true,
                      })
                    } else {
                      toast.info('Edit Mode disabled. Timetable is now in view-only mode.', {
                        position: 'top-right',
                        autoClose: 2000,
                        hideProgressBar: true,
                        closeOnClick: true,
                        pauseOnHover: true,
                        draggable: true,
                      })
                    }
                  }, 500)
                }}
                disabled={editModeLoading}
                style={{
                  transition: 'all 0.3s ease-in-out',
                  opacity: editModeLoading ? 0.6 : 1,
                }}
              />
              <label
                className='form-check-label fw-semibold text-gray-600 ms-2'
                htmlFor='editModeSwitch'
                style={{
                  transition: 'all 0.3s ease-in-out',
                  opacity: editModeLoading ? 0.8 : 1,
                }}
              >
                {editModeLoading ? (
                  <span
                    className='d-inline-block'
                    style={{
                      width: '60px',
                      transition: 'all 0.3s ease-in-out',
                      opacity: editModeLoading ? 1 : 0,
                      transform: editModeLoading ? 'translateX(0)' : 'translateX(-10px)',
                    }}
                  >
                    <Spinner size='sm' type='border' />
                  </span>
                ) : (
                  <span
                    style={{
                      transition: 'all 0.3s ease-in-out',
                      opacity: editModeLoading ? 0 : 1,
                      transform: editModeLoading ? 'translateX(-10px)' : 'translateX(0)',
                      display: 'inline-block',
                    }}
                  >
                    Edit Mode
                  </span>
                )}
              </label>
            </div>
            {/* View Timetable Report Button */}
            <Button
              variant='primary'
              size='sm'
              style={{width: 225, height: 36, flexShrink: 0}}
              onClick={handleViewReport}
              disabled={reportLoading}
            >
              {reportLoading ? (
                <Spinner size='sm' type='border' color='light' />
              ) : (
                intl.formatMessage({id: 'SCHEDULE.TIMETABLE.VIEW_TIMETABLE_VALIDATION_REPORT'})
              )}
            </Button>
            {/* Show/Hide Axis Configuration Button */}
            <Button
              variant={showFilters ? 'danger' : 'primary'}
              size='sm'
              style={{
                width: 50,
                height: 36,
                flexShrink: 0,
                padding: '8px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
              onClick={() => {
                setFiltersLoading(true)
                // Add a small delay to simulate loading and show the spinner
                setTimeout(() => {
                  setShowFilters(!showFilters)
                  setFiltersLoading(false)
                }, 25)
              }}
              disabled={filtersLoading}
            >
              {filtersLoading ? (
                <Spinner size='sm' type='border' color='light' />
              ) : showFilters ? (
                <span className='svg-icon svg-icon-primary svg-icon-2x'>
                  <svg
                    xmlns='http://www.w3.org/2000/svg'
                    xmlnsXlink='http://www.w3.org/1999/xlink'
                    width='24px'
                    height='24px'
                    viewBox='0 0 24 24'
                    version='1.1'
                  >
                    <title>Hide Axis Configuration</title>
                    <defs />
                    <g stroke='none' strokeWidth='1' fill='none' fillRule='evenodd'>
                      <rect x='0' y='0' width='24' height='24' />
                      <path
                        d='M5.5,4 L9.5,4 C10.3284271,4 11,4.67157288 11,5.5 L11,6.5 C11,7.32842712 10.3284271,8 9.5,8 L5.5,8 C4.67157288,8 4,7.32842712 4,6.5 L4,5.5 C4,4.67157288 4.67157288,4 5.5,4 Z M14.5,16 L18.5,16 C19.3284271,16 20,16.6715729 20,17.5 L20,18.5 C20,19.3284271 19.3284271,20 18.5,20 L14.5,20 C13.6715729,20 13,19.3284271 13,18.5 L13,17.5 C13,16.6715729 13.6715729,16 14.5,16 Z'
                        fill='#ffffff'
                      />
                      <path
                        d='M5.5,10 L9.5,10 C10.3284271,10 11,10.6715729 11,11.5 L11,18.5 C11,19.3284271 10.3284271,20 9.5,20 L5.5,20 C4.67157288,20 4,19.3284271 4,18.5 L4,11.5 C4,10.6715729 4.67157288,10 5.5,10 Z M14.5,4 L18.5,4 C19.3284271,4 20,4.67157288 20,5.5 L20,12.5 C20,13.3284271 19.3284271,14 18.5,14 L14.5,14 C13.6715729,14 13,13.3284271 13,12.5 L13,5.5 C13,4.67157288 13.6715729,4 14.5,4 Z'
                        fill='#ffffff'
                        opacity='0.3'
                      />
                    </g>
                  </svg>
                </span>
              ) : (
                <span className='svg-icon svg-icon-primary svg-icon-2x'>
                  <svg
                    xmlns='http://www.w3.org/2000/svg'
                    xmlnsXlink='http://www.w3.org/1999/xlink'
                    width='24px'
                    height='24px'
                    viewBox='0 0 24 24'
                    version='1.1'
                  >
                    <title>Show Axis Configuration</title>
                    <defs />
                    <g stroke='none' strokeWidth='1' fill='none' fillRule='evenodd'>
                      <rect x='0' y='0' width='24' height='24' />
                      <path
                        d='M5.5,4 L9.5,4 C10.3284271,4 11,4.67157288 11,5.5 L11,6.5 C11,7.32842712 10.3284271,8 9.5,8 L5.5,8 C4.67157288,8 4,7.32842712 4,6.5 L4,5.5 C4,4.67157288 4.67157288,4 5.5,4 Z M14.5,16 L18.5,16 C19.3284271,16 20,16.6715729 20,17.5 L20,18.5 C20,19.3284271 19.3284271,20 18.5,20 L14.5,20 C13.6715729,20 13,19.3284271 13,18.5 L13,17.5 C13,16.6715729 13.6715729,16 14.5,16 Z'
                        fill='#ffffff'
                      />
                      <path
                        d='M5.5,10 L9.5,10 C10.3284271,10 11,10.6715729 11,11.5 L11,18.5 C11,19.3284271 10.3284271,20 9.5,20 L5.5,20 C4.67157288,20 4,19.3284271 4,18.5 L4,11.5 C4,10.6715729 4.67157288,10 5.5,10 Z M14.5,4 L18.5,4 C19.3284271,4 20,4.67157288 20,5.5 L20,12.5 C20,13.3284271 19.3284271,14 18.5,14 L14.5,14 C13.6715729,14 13,13.3284271 13,12.5 L13,5.5 C13,4.67157288 13.6715729,4 14.5,4 Z'
                        fill='#ffffff'
                        opacity='0.3'
                      />
                    </g>
                  </svg>
                </span>
              )}
            </Button>
            {editMode && (
              <>
                {/* Show Pending Changes Button */}
                {/* <Button
                  className='btn btn-sm btn-warning'
                  style={{width: 180, height: 36, flexShrink: 0}}
                  onClick={() => {
                    setPendingChangesLoading(true)
                    // Add a small delay to simulate loading and show the spinner
                    setTimeout(() => {
                      const event = new CustomEvent('showPendingChangesModal')
                      window.dispatchEvent(event)
                      setPendingChangesLoading(false)
                    }, 500)
                  }}
                  disabled={pendingChangesLoading}
                >
                  {pendingChangesLoading ? (
                    <>
                      <Spinner size='sm' type='border' color='light' />
                      <span className='ms-1'>Loading Changes...</span>
                    </>
                  ) : (
                    'View Pending Changes'
                  )}
                </Button> */}
                {/* Save Changes in Timetable Button */}
                <Button
                  variant='success'
                  size='sm'
                  style={{
                    width: 50,
                    height: 36,
                    flexShrink: 0,
                    padding: '8px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                  onClick={handleSaveChanges}
                  disabled={saveLoading}
                  title='Save Changes'
                >
                  {saveLoading ? (
                    <>
                      <Spinner size='sm' type='border' color='light' />
                      <span className='ms-1'>{intl.formatMessage({id: 'GENERAL.SAVING'})}</span>
                    </>
                  ) : (
                    <i
                      className='fa-solid fa-floppy-disk'
                      style={{fontSize: '21px', marginLeft: '5px'}}
                    ></i>
                  )}
                </Button>
              </>
            )}
            {/* Download PDF Button */}
            <Button
              className='btn btn-sm btn-icon btn-light-danger m-1'
              style={{marginRight: '8px'}}
              onClick={reactToPrintFn}
              title={intl.formatMessage({id: 'SCHEDULE.TIMETABLE.REPORT.DOWNLOAD_PDF'})}
            >
              <i className='fa fa-file-pdf' style={{color: '#fff', fontSize: '20px'}}></i>
            </Button>
            {/* Delete Timetable Button */}
            {/* <Button
              variant='danger'
              size='sm'
              style={{
                width: 50,
                height: 36,
                flexShrink: 0,
                padding: '8px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
              onClick={handleDeleteTimetable}
              disabled={deleteLoading}
              title='Delete Timetable'
            >
              <i className='fa fa-trash-can p-0' style={{fontSize: '17px'}}></i>
            </Button> */}
          </div>
        </Col>
      </Row>

      {/* Filters Section with Collapse */}
      <Collapse in={showFilters}>
        <div>
          <Filters filters={filters} setFilters={setFilters} />
        </div>
      </Collapse>

      {/* Printable Grid Rendering */}
      {/* Print CSS to shrink timetable for print without breaking structure */}
      <style>{`
        @media print {
          .scheduling-grid-component {
            transform: scale(0.997);
            transform-origin: top left;
            margin-left: 8px;
          }
          .scheduling-grid-component > div[style*="overflow"] {
            overflow: visible !important;
            height: auto !important;
            max-height: none !important;
            width: auto !important;
            max-width: none !important;
          }
        }
      `}</style>
      <div ref={printRef} className='printable-timetable-area'>
        <div
          className='d-print-block d-none'
          style={{
            marginBottom: 16,
            marginTop: 32,
            position: 'relative',
          }}
        >
          <h1 style={{color: '#154360', textAlign: 'center'}}>
            AI Timetable - The Lyceum
            {(getSelectedTeacherName() || getSelectedClassName()) && (
              <div style={{fontSize: '16px', marginTop: '8px', color: '#666'}}>
                {getSelectedTeacherName() && `Teacher: ${getSelectedTeacherName()}`}
                {getSelectedTeacherName() && getSelectedClassName() && ' | '}
                {getSelectedClassName() && `Class: ${getSelectedClassName()}`}
              </div>
            )}
          </h1>
          <div style={{position: 'absolute', right: 10, top: 0}}>
            <span style={{fontSize: '10px', color: '#888'}}>
              Created at: {new Date().toLocaleString()}
            </span>
          </div>
        </div>
        <SchedulingGrid
          filters={filters}
          handleOpenEventDetails={handleOpenEventDetails}
          timetableData={timetable}
          handleDeleteTimetable={handleDeleteTimetable}
          editMode={editMode}
          onEventAdded={loadTimetable}
          handleSaveChanges={handleSaveChanges}
          saveLoading={saveLoading}
          failedConstraints={failedConstraints}
        />
      </div>

      {/* Event Details Popover - Only shown in view mode, not edit mode */}
      {popoverInfo && (
        <PopoverDetails popoverInfo={popoverInfo} handleClosePopover={handleClosePopover} />
      )}

      {/* Edit Event Modal - Directly shown in edit mode */}
      {showEditModal && currentEvent && (
        <EditEventModal
          show={showEditModal}
          onHide={handleEditModalClose}
          eventData={currentEvent}
          onSave={handleEventEdited}
        />
      )}

      {/* Timetable Report Modal */}
      <TimetableReport
        show={showReportModal}
        onHide={() => setShowReportModal(false)}
        initialReportData={reportData}
      />
    </Container>
  )
}

export default ViewTimetable
