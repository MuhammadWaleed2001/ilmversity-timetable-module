import Spinner from 'common/components/Spinner'
import moment from 'moment'
import React, {useEffect, useState} from 'react'
import {Button, Card, Col, Row} from 'react-bootstrap'
import {useIntl} from 'react-intl'
import {useDispatch, useSelector} from 'react-redux'
import {useNavigate} from 'react-router'
import {toast} from 'react-toastify'
import {RootState} from 'setup'
// Actions
import {getBranches} from 'setup/redux/Actions/Branch/branch'
import {deleteLevel, getLevels} from 'setup/redux/Actions/Level/level'
import {
  REDUX_SET_SELECTED_BRANCH_ID,
  REDUX_SET_SELECTED_DURATION_ID,
  REDUX_SET_SELECTED_LEVEL_ID,
  REDUX_SET_SELECTED_VERSION_ID,
} from 'setup/redux/Actions/Timetable/ActionTypes/ReduxActionTypes'
import {
  activateVersion,
  deactivateVersion,
  deleteDuration,
  generateTimetable,
  getAllDurations,
  getAllVersions,
} from 'setup/redux/Actions/Timetable/timetable'
import Swal from 'sweetalert2'

// Components
import AddLevelModal from '../../../level/components/AddLevelModal'
import AddDurationModal from '../duration/AddDurationModal'
import UpdateDurationModal from '../duration/UpdateDurationModal'
import './AITimetable.css'
import ActivateTimetableModal from './ActivateTimetableModal'
import DeactivateTimetableModal from './DeactivateTimetableModal'

// Interfaces for the selected types
interface Branch {
  id: number
  name: string
  [key: string]: any
}

interface Level {
  id: number
  name: string
  branchId?: number
  [key: string]: any
}

interface Duration {
  id: number
  period: string
  start_date: string
  end_date: string
  status: number
  levelId: number
  [key: string]: any
}

interface Version {
  id: number
  version_number: number
  version_name: string
  active: number
}

const AITimetable: React.FC = () => {
  const dispatch = useDispatch()
  const intl = useIntl()
  const navigate = useNavigate()

  // Get values from Redux store
  const selectedBranchIdFromRedux = useSelector<RootState>(
    (state) => state.mainReducer.selectedBranchId
  ) as number | null
  const selectedLevelIdFromRedux = useSelector<RootState>(
    (state) => state.mainReducer.selectedLevelId
  ) as number | null
  const selectedDurationIdFromRedux = useSelector<RootState>(
    (state) => state.mainReducer.selectedDurationId
  ) as number | null
  const selectedVersionIdFromRedux = useSelector<RootState>(
    (state) => state.mainReducer.selectedVersionId
  ) as number | null

  // Helper functions to create Redux actions
  const setReduxBranchId = (branchId: number | null) => ({
    type: REDUX_SET_SELECTED_BRANCH_ID,
    payload: branchId,
  })

  const setReduxLevelId = (levelId: number | null) => ({
    type: REDUX_SET_SELECTED_LEVEL_ID,
    payload: levelId,
  })

  const setReduxDurationId = (durationId: number | null) => ({
    type: REDUX_SET_SELECTED_DURATION_ID,
    payload: durationId,
  })

  const setReduxVersionId = (versionId: number | null) => ({
    type: REDUX_SET_SELECTED_VERSION_ID,
    payload: versionId,
  })
  // State for data
  const [branches, setBranches] = useState<Branch[]>([])
  const [levels, setLevels] = useState<Level[]>([])
  const [durations, setDurations] = useState<Duration[]>([])
  const [versions, setVersions] = useState<Version[]>([])

  // State for selections - initialize from Redux store only if coming from timetable view
  const [selectedBranchId, setSelectedBranchId] = useState<number | null>(() => {
    const isComingFromTimetableView = sessionStorage.getItem('fromTimetableView')
    return isComingFromTimetableView === 'true' ? selectedBranchIdFromRedux : null
  })
  const [selectedLevelId, setSelectedLevelId] = useState<number | null>(() => {
    const isComingFromTimetableView = sessionStorage.getItem('fromTimetableView')
    return isComingFromTimetableView === 'true' ? selectedLevelIdFromRedux : null
  })
  const [selectedDurationId, setSelectedDurationId] = useState<number | null>(() => {
    const isComingFromTimetableView = sessionStorage.getItem('fromTimetableView')
    return isComingFromTimetableView === 'true' ? selectedDurationIdFromRedux : null
  })
  const [selectedVersionId, setSelectedVersionId] = useState<number | null>(() => {
    const isComingFromTimetableView = sessionStorage.getItem('fromTimetableView')
    return isComingFromTimetableView === 'true' ? selectedVersionIdFromRedux : null
  })
  const [isVersionSelected, setIsVersionSelected] = useState(false)
  const [loadingBranches, setLoadingBranches] = useState(false)
  const [loadingLevels, setLoadingLevels] = useState(false)
  const [loadingDurations, setLoadingDurations] = useState(false)
  const [loadingVersions, setLoadingVersions] = useState(false)
  const [showAddLevelModal, setShowAddLevelModal] = useState(false)
  const [showAddDurationModal, setShowAddDurationModal] = useState(false)
  const [levelToEdit, setLevelToEdit] = useState<Level | null>(null)
  const [showEditLevelModal, setShowEditLevelModal] = useState(false)
  const [durationToEdit, setDurationToEdit] = useState<Duration | null>(null)
  const [showEditDurationModal, setShowEditDurationModal] = useState(false)
  const [showActivateTimetableModal, setShowActivateTimetableModal] = useState(false)
  const [versionToActivate, setVersionToActivate] = useState<Version | null>(null)
  const [showDeactivateTimetableModal, setShowDeactivateTimetableModal] = useState(false)
  const [versionToDeactivate, setVersionToDeactivate] = useState<Version | null>(null)

  // State for animation keys
  const [animationKeys, setAnimationKeys] = useState({
    branch: 0,
    level: 0,
    term: 0,
    version: 0,
  })
  // Fetch branches on component mount
  useEffect(() => {
    fetchBranches()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Load data based on Redux state when component mounts (only if coming back from timetable view)
  useEffect(() => {
    // Check if we're coming back from timetable view by checking sessionStorage
    const isComingFromTimetableView = sessionStorage.getItem('fromTimetableView')

    if (isComingFromTimetableView === 'true') {
      // Clear the flag
      sessionStorage.removeItem('fromTimetableView')

      if (selectedBranchIdFromRedux) {
        // If there's a stored branch ID, fetch its levels
        fetchLevels(selectedBranchIdFromRedux)
      }
      if (selectedLevelIdFromRedux) {
        // If there's a stored level ID, fetch its durations
        fetchDurations(selectedLevelIdFromRedux)
      }
      if (selectedDurationIdFromRedux) {
        // If there's a stored duration ID, fetch its versions
        fetchVersions(selectedDurationIdFromRedux)
      }
    } else {
      // If not coming from timetable view, clear all Redux selections
      dispatch(setReduxBranchId(null))
      dispatch(setReduxLevelId(null))
      dispatch(setReduxDurationId(null))
      dispatch(setReduxVersionId(null))

      // Reset local state as well
      setSelectedBranchId(null)
      setSelectedLevelId(null)
      setSelectedDurationId(null)
      setSelectedVersionId(null)
      setIsVersionSelected(false)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  // Fetch levels when branch selection changes
  useEffect(() => {
    if (selectedBranchId) {
      fetchLevels(selectedBranchId)
    } else {
      setLevels([]) // Clear levels when no branch is selected
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedBranchId])

  // Fetch durations when level selection changes
  useEffect(() => {
    if (selectedLevelId) {
      fetchDurations(selectedLevelId)
    } else {
      setDurations([]) // Clear durations when no level is selected
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedLevelId])

  // Fetch versions when duration selection changes
  useEffect(() => {
    if (selectedDurationId) {
      fetchVersions(selectedDurationId)
    } else {
      setVersions([]) // Clear versions when no duration is selected
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedDurationId])

  const fetchBranches = () => {
    setLoadingBranches(true)
    const onSuccess = (res: any) => {
      if (res?.result) {
        setBranches(res.result)
      }
      setLoadingBranches(false)
    }
    const onFailure = () => {
      toast.error(intl.formatMessage({id: 'GENERAL.SOMETHING_WENT_WRONG'}))
      setLoadingBranches(false)
    }
    dispatch(getBranches({}, onSuccess, onFailure))
  } // Fetch level data filtered by branch id
  const fetchLevels = (branchId: number) => {
    setLoadingLevels(true)
    const onSuccess = (res: any) => {
      if (res?.result?.data) {
        // Filter levels by branchId using multiple possible property names
        const filteredLevels = res.result.data.filter((level: any) => {
          // Check multiple possible property names for branch reference
          const levelBranchId =
            level.branchId || level.branch_id || level.Branch_id || level.BranchId
          return levelBranchId === branchId || levelBranchId === String(branchId)
        })

        setLevels(filteredLevels)
      } else {
        setLevels([])
      }
      setLoadingLevels(false)
    }
    const onFailure = () => {
      toast.error(intl.formatMessage({id: 'GENERAL.SOMETHING_WENT_WRONG'}))
      setLoadingLevels(false)
    }
    // Try passing branchId as a parameter first, fallback to filtering on frontend
    dispatch(getLevels({branchId}, onSuccess, onFailure))
  }

  // Fetch durations filtered by level id
  const fetchDurations = (levelId: number) => {
    setLoadingDurations(true)
    const onSuccess = (res: any) => {
      if (res?.result?.data) {
        setDurations(res.result.data)
      } else if (res?.result) {
        // Some APIs return result directly without a data property
        setDurations(res.result)
      } else {
        setDurations([])
      }
      setLoadingDurations(false)
    }
    const onFailure = (error: any) => {
      console.error('Failed to fetch durations:', error)
      toast.error(intl.formatMessage({id: 'GENERAL.SOMETHING_WENT_WRONG'}))
      setLoadingDurations(false)
    }

    dispatch(
      getAllDurations(
        {
          levelId: levelId,
        },
        onSuccess,
        onFailure
      )
    )
  }

  // Fetch versions filtered by duration id
  const fetchVersions = (durationId: number) => {
    setLoadingVersions(true)
    const onSuccess = (res: any) => {
      if (res?.result) {
        setVersions(res.result)
      } else {
        setVersions([])
      }
      setLoadingVersions(false)
    }
    const onFailure = (error: any) => {
      console.error('getAllVersions failed:', error)
      toast.error(intl.formatMessage({id: 'GENERAL.SOMETHING_WENT_WRONG'}))
      setLoadingVersions(false)
    }
    // Pass duration_id in the payload as required by the API
    dispatch(
      getAllVersions(
        {
          duration_id: durationId,
        },
        onSuccess,
        onFailure
      )
    )
  }
  // Handle branch selection/deselection
  const handleBranchSelection = (branchId: number) => {
    // Always update animation key to force re-render
    setAnimationKeys((prev) => ({...prev, branch: prev.branch + 1}))

    // If the same branch is clicked again, deselect it and reset level and term selections
    if (selectedBranchId === branchId) {
      setSelectedBranchId(null)
      setSelectedLevelId(null)
      setSelectedDurationId(null)
      setSelectedVersionId(null)
      setIsVersionSelected(false)
      setVersions([]) // Clear versions when deselecting branch
      // Clear Redux state
      dispatch(setReduxBranchId(null))
      dispatch(setReduxLevelId(null))
      dispatch(setReduxDurationId(null))
      dispatch(setReduxVersionId(null))
    } else {
      setSelectedBranchId(branchId)
      setSelectedLevelId(null)
      setSelectedDurationId(null)
      setSelectedVersionId(null)
      setIsVersionSelected(false)
      setVersions([]) // Clear versions when changing branch
      // Update Redux state
      dispatch(setReduxBranchId(branchId))
      dispatch(setReduxLevelId(null))
      dispatch(setReduxDurationId(null))
      dispatch(setReduxVersionId(null))
    }
  }

  // Handle level selection/deselection
  const handleLevelSelection = (levelId: number) => {
    // Always update animation key to force re-render
    setAnimationKeys((prev) => ({...prev, level: prev.level + 1}))

    // If the same level is clicked again, deselect it and reset term selection
    if (selectedLevelId === levelId) {
      setSelectedLevelId(null)
      setSelectedDurationId(null)
      setSelectedVersionId(null)
      setIsVersionSelected(false)
      setVersions([]) // Clear versions when deselecting level
      // Dispatch Redux actions to clear state
      dispatch(setReduxLevelId(null))
      dispatch(setReduxDurationId(null))
      dispatch(setReduxVersionId(null))
    } else {
      setSelectedLevelId(levelId)
      setSelectedDurationId(null)
      setSelectedVersionId(null)
      setIsVersionSelected(false)
      setVersions([]) // Clear versions when changing level
      // Dispatch Redux actions to store state
      dispatch(setReduxLevelId(levelId))
      dispatch(setReduxDurationId(null))
      dispatch(setReduxVersionId(null))
    }
  }

  // Handle duration selection/deselection
  const handleDurationSelection = (durationId: number) => {
    // Always update animation key to force re-render
    setAnimationKeys((prev) => ({...prev, term: prev.term + 1}))

    // If the same duration is clicked again, deselect it
    if (selectedDurationId === durationId) {
      setSelectedDurationId(null)
      setSelectedVersionId(null)
      setIsVersionSelected(false)
      setVersions([]) // Clear versions when deselecting duration
      // Dispatch Redux action to clear state
      dispatch(setReduxDurationId(null))
      dispatch(setReduxVersionId(null))
    } else {
      setSelectedDurationId(durationId)
      setSelectedVersionId(null)
      setIsVersionSelected(false)
      // Dispatch Redux action to store state
      dispatch(setReduxDurationId(durationId))
      dispatch(setReduxVersionId(null))
      // fetchVersions will be called by useEffect
    }
  }

  // Handle version selection/deselection
  const handleVersionSelection = (versionId: number) => {
    // If version is already selected for viewing, prevent further interaction
    if (isVersionSelected) {
      return
    }

    // Always update animation key to force re-render
    setAnimationKeys((prev) => ({...prev, version: prev.version + 1}))

    // If the same version is clicked again, deselect it
    if (selectedVersionId === versionId) {
      setSelectedVersionId(null)
      // Dispatch Redux action to clear state
      dispatch(setReduxVersionId(null))
    } else {
      setSelectedVersionId(versionId)
      setIsVersionSelected(true)
      // Dispatch Redux action to store state
      dispatch(setReduxVersionId(versionId))
      // Automatically navigate to view timetable when version is selected
      handleViewTimetable(versionId)
    }
  }

  // Handle delete duration
  const handleDeleteDuration = (durationId: number) => {
    Swal.fire({
      title: intl.formatMessage({id: 'DURATION.DELETE.TITLE'}),
      text: intl.formatMessage({id: 'DURATION.DELETE.MESSAGE'}),
      icon: 'question',
      showCancelButton: true,
      customClass: {
        popup: 'delete-duration-modal',
      },
      cancelButtonText: intl.formatMessage({id: 'GENERAL.NO'}),
      confirmButtonText: intl.formatMessage({id: 'GENERAL.YES'}),
    }).then((result) => {
      if (result.isConfirmed) {
        dispatch(
          deleteDuration(
            durationId,
            () => {
              // On success: refresh durations and clear selection if the deleted duration was selected
              if (selectedLevelId) {
                fetchDurations(selectedLevelId)
              }
              if (selectedDurationId === durationId) {
                setSelectedDurationId(null)
                setSelectedVersionId(null)
                setVersions([]) // Clear versions when duration is deleted
                // Clear Redux state
                dispatch(setReduxDurationId(null))
                dispatch(setReduxVersionId(null))
              }
              toast.success(intl.formatMessage({id: 'DURATION.DELETE.SUCCESS'}))
            },
            () => {
              toast.error(intl.formatMessage({id: 'GENERAL.SOMETHING_WENT_WRONG'}))
            }
          )
        )
      }
    })
  }

  // Handle delete level
  const handleDeleteLevel = (levelId: number, levelName: string) => {
    Swal.fire({
      title: intl.formatMessage({id: 'LEVEL.DELETE.TITLE'}),
      text: intl.formatMessage({id: 'LEVEL.DELETE.MESSAGE'}, {levelName: levelName}),
      icon: 'question',
      showCancelButton: true,
      customClass: {
        popup: 'delete-level-modal',
      },
      cancelButtonText: intl.formatMessage({id: 'GENERAL.NO'}),
      confirmButtonText: intl.formatMessage({id: 'GENERAL.YES'}),
    }).then((result) => {
      if (result.isConfirmed) {
        dispatch(
          deleteLevel(
            levelId,
            () => {
              // On success: refresh levels and clear selection if the deleted level was selected
              if (selectedBranchId) {
                fetchLevels(selectedBranchId)
              }
              if (selectedLevelId === levelId) {
                setSelectedLevelId(null)
                setSelectedDurationId(null)
                setSelectedVersionId(null)
                setVersions([]) // Clear versions when level is deleted
                // Clear Redux state
                dispatch(setReduxLevelId(null))
                dispatch(setReduxDurationId(null))
                dispatch(setReduxVersionId(null))
              }
              toast.success(intl.formatMessage({id: 'LEVEL.DELETE.SUCCESS'}))
            },
            () => {
              toast.error(intl.formatMessage({id: 'GENERAL.SOMETHING_WENT_WRONG'}))
            }
          )
        )
      }
    })
  }

  // Handle edit level
  const handleEditLevel = (level: Level) => {
    setLevelToEdit(level)
    setShowEditLevelModal(true)
  }

  // Handle edit duration
  const handleEditDuration = (duration: Duration) => {
    setDurationToEdit(duration)
    setShowEditDurationModal(true)
  }

  // Handle view timetable
  const handleViewTimetable = (versionId: number) => {
    const payload = {
      version_id: versionId,
    }

    const onSuccess = () => {
      // Set flag to indicate we're going to timetable view
      sessionStorage.setItem('fromTimetableView', 'true')
      // Navigate to timetable generation page
      navigate('/institute/schedule/timetable/view')
    }

    const onFailure = (error: any) => {
      console.error('Generate timetable failed:', error)
      toast.error(intl.formatMessage({id: 'GENERAL.SOMETHING_WENT_WRONG'}))
    }

    dispatch(generateTimetable(payload, onSuccess, onFailure))
  }

  // Handle activate/deactivate version
  const handleActivateVersion = (versionId: number) => {
    if (!selectedDurationId) {
      toast.error('Duration not selected')
      return
    }

    // Find the version to check if it's currently active
    const version = versions.find((v) => v.id === versionId)
    const isActive = version?.active === 1

    if (isActive) {
      // If version is active, show deactivation modal
      setVersionToDeactivate(version || null)
      setShowDeactivateTimetableModal(true)
    } else {
      // If version is inactive, show activation modal
      setVersionToActivate(version || null)
      setShowActivateTimetableModal(true)
    }
  }

  // Handle activation confirmation from Formik modal
  const handleActivationConfirm = (startDate: string, endDate: string) => {
    if (!versionToActivate || !selectedDurationId) return

    const payload = {
      version_id: versionToActivate.id,
      duration_id: selectedDurationId,
      start_date: formatDateToDDMMYYYY(startDate),
      end_date: formatDateToDDMMYYYY(endDate),
    }

    const onSuccess = () => {
      // Refresh versions to get updated active status
      if (selectedDurationId) {
        fetchVersions(selectedDurationId)
      }
      // Close modal
      setShowActivateTimetableModal(false)
      setVersionToActivate(null)
      // Show success message
      Swal.fire({
        title: 'Timetable Activated!',
        html: `
          <div class="text-center">
            <p class="mb-3">Version V${versionToActivate?.version_number} has been successfully activated.</p>
            <div class="alert alert-success">
              <i class="fas fa-check-circle me-2"></i>
              This timetable is now active and visible to students and faculty.
            </div>
          </div>
        `,
        icon: 'success',
        confirmButtonText: 'Great!',
        confirmButtonColor: '#198754',
      })
    }

    const onFailure = (error: any) => {
      console.error('Activate version failed:', error)
      toast.error(intl.formatMessage({id: 'GENERAL.SOMETHING_WENT_WRONG'}))
    }

    dispatch(activateVersion(payload, onSuccess, onFailure))
  }

  // Handle deactivation confirmation from modal
  const handleDeactivationConfirm = () => {
    if (!versionToDeactivate) return

    const onSuccess = () => {
      // Refresh versions to get updated active status
      if (selectedDurationId) {
        fetchVersions(selectedDurationId)
      }
      // Close modal
      setShowDeactivateTimetableModal(false)
      setVersionToDeactivate(null)
      // Show success message
      Swal.fire({
        title: 'Timetable Successfully Deactivated',
        html: `
          <div class="text-center" style="padding: 1rem 0;">
            <div style="color: #495057; font-size: 1.1rem; margin-bottom: 1.5rem; line-height: 1.5;">
              Timetable version <span style="background: #28a745; color: white; padding: 0.25rem 0.75rem; border-radius: 15px; font-weight: 600; margin: 0 0.25rem;">V${versionToDeactivate?.version_number}</span> has been successfully deactivated from the system.
            </div>
            <div style="background: linear-gradient(135deg, #d4edda 0%, #c3e6cb 100%); border: 1px solid #b8dacd; border-radius: 8px; padding: 1.25rem; margin: 1rem 0;">
              <div style="color: #155724; font-weight: 500; font-size: 0.95rem; line-height: 1.4;">
                <i class="fas fa-check-circle me-2" style="color: #28a745; font-size: 1.2rem;"></i>
                <strong>Status Update:</strong> This timetable is no longer active and has been removed from student and faculty access. Academic scheduling for this version has been suspended.
              </div>
            </div>
            <div style="color: #6c757d; font-size: 0.9rem; margin-top: 1rem;">
              <i class="fas fa-info-circle me-1"></i>
              You can reactivate this version or create a new one at any time.
            </div>
          </div>
        `,
        icon: 'success',
        confirmButtonText: '<i class="fas fa-check me-2"></i>Understood',
        confirmButtonColor: '#28a745',
        width: '650px',
        buttonsStyling: true,
      })
    }

    const onFailure = (error: any) => {
      console.error('Deactivate version failed:', error)
      toast.error(intl.formatMessage({id: 'GENERAL.SOMETHING_WENT_WRONG'}))
    }

    dispatch(deactivateVersion(versionToDeactivate.id, onSuccess, onFailure))
  }

  // Helper to format date to DD-MM-YYYY using moment
  // Handles multiple input formats and ensures output is always DD-MM-YYYY for backend API
  function formatDateToDDMMYYYY(dateStr: string) {
    if (!dateStr) return ''

    // Try to parse as YYYY-MM-DD format first (from HTML date input)
    const momentDate = moment(dateStr, 'YYYY-MM-DD', true)
    if (momentDate.isValid()) {
      return momentDate.format('DD-MM-YYYY')
    }

    // If already in DD-MM-YYYY format, return as is
    const ddmmyyyyDate = moment(dateStr, 'DD-MM-YYYY', true)
    if (ddmmyyyyDate.isValid()) {
      return dateStr
    }

    // Fallback: try to parse any valid date format
    const fallbackDate = moment(dateStr)
    if (fallbackDate.isValid()) {
      return fallbackDate.format('DD-MM-YYYY')
    }

    return ''
  }

  return (
    <div>
      <div className='d-flex justify-content-between align-items-center mb-5'>
        <h3 className='mb-0'>{intl.formatMessage({id: 'SCHEDULE.TIMETABLE.AI.TITLE'})}</h3>
      </div>
      <Row className='g-5 g-xl-8'>
        {/* Branch Selection Card */}
        <Col xl={3}>
          <Card className='card-xl-stretch mb-xl-8'>
            <Card.Header className='border-0 pt-5'>
              <Card.Title as='h3' className='d-flex align-items-center'>
                <i
                  className='fa-solid fa-code-branch text-primary me-3'
                  style={{fontSize: '1.5rem'}}
                ></i>
                {intl.formatMessage({id: 'SCHEDULE.TIMETABLE.AI.SELECT_BRANCH'})}
                <span className='text-danger ms-1'>*</span>
              </Card.Title>
            </Card.Header>
            <Card.Body className='pt-3 pb-0'>
              {loadingBranches ? (
                <div className='d-flex justify-content-center py-5'>
                  <Spinner color='primary' />
                </div>
              ) : branches.length === 0 ? (
                <div className='alert alert-info'>
                  {intl.formatMessage({id: 'SCHEDULE.TIMETABLE.AI.NO_BRANCHES'})}
                </div>
              ) : (
                <div className='d-flex flex-column'>
                  {' '}
                  {branches.map((branch) => (
                    <Button
                      key={`branch-${branch.id}-${animationKeys.branch}`}
                      className={`btn mb-3 ${
                        selectedBranchId === branch.id ? 'btn-primary' : 'btn-light-primary'
                      }`}
                      onClick={() => handleBranchSelection(branch.id)}
                    >
                      {branch.name}
                    </Button>
                  ))}
                </div>
              )}
            </Card.Body>
          </Card>
        </Col>{' '}
        {/* Level Selection Card (only show if branch is selected) */}
        {selectedBranchId && (
          <Col xl={3}>
            <Card className='card-xl-stretch mb-xl-8'>
              {' '}
              <Card.Header className='border-0 pt-5 d-flex justify-content-between'>
                <Card.Title as='h3' className='d-flex align-items-center'>
                  <i
                    className='fa-solid fa-layer-group text-primary me-3'
                    style={{fontSize: '1.5rem'}}
                  ></i>
                  {intl.formatMessage({id: 'SCHEDULE.TIMETABLE.AI.SELECT_LEVEL'})}
                  <span className='text-danger ms-1'>*</span>
                </Card.Title>{' '}
                <Button
                  className='btn btn-icon btn-light-primary btn-sm'
                  onClick={() => setShowAddLevelModal(true)}
                  title='Add Level'
                >
                  <i className='fa-solid fa-plus'></i>
                </Button>
              </Card.Header>
              <Card.Body className='pt-3 pb-0'>
                {loadingLevels ? (
                  <div className='d-flex justify-content-center py-5'>
                    <Spinner color='primary' />
                  </div>
                ) : levels.length === 0 ? (
                  <div className='alert alert-info'>
                    {intl.formatMessage({id: 'SCHEDULE.TIMETABLE.AI.NO_LEVELS_FOR_BRANCH'})}
                  </div>
                ) : (
                  <div className='d-flex flex-column'>
                    {levels.map((level) => (
                      <div
                        key={`level-${level.id}-${animationKeys.level}`}
                        className='d-flex mb-3 level-item-container'
                      >
                        {' '}
                        <Button
                          className={`flex-grow-1 me-2 ${
                            selectedLevelId === level.id ? 'btn-primary' : 'btn-light-primary'
                          }`}
                          onClick={() => handleLevelSelection(level.id)}
                        >
                          {level.name}
                        </Button>{' '}
                        <Button
                          className='btn timetable-edit-btn btn-icon me-2'
                          onClick={(e) => {
                            e.stopPropagation()
                            handleEditLevel(level)
                          }}
                          title={intl.formatMessage({id: 'GENERAL.UPDATE'})}
                        >
                          <i className='fas fa-pen' style={{fontSize: '15px'}}></i>
                        </Button>
                        <Button
                          className='btn timetable-delete-btn btn-icon me-0'
                          onClick={(e) => {
                            e.stopPropagation()
                            handleDeleteLevel(level.id, level.name)
                          }}
                          title={intl.formatMessage({id: 'GENERAL.DELETE'})}
                        >
                          <i className='fa-solid fa-trash' style={{fontSize: '15px'}}></i>
                        </Button>
                      </div>
                    ))}
                  </div>
                )}
              </Card.Body>
            </Card>
          </Col>
        )}{' '}
        {/* Duration Selection Card (only show if level is selected) */}
        {selectedBranchId && selectedLevelId && (
          <Col xl={3}>
            <Card className='card-xl-stretch mb-xl-8'>
              <Card.Header className='border-0 pt-5 d-flex justify-content-between'>
                <Card.Title as='h3' className='d-flex align-items-center'>
                  <div className='position-relative me-3'>
                    <i
                      className='fa-solid fa-calendar text-primary'
                      style={{fontSize: '1.5rem'}}
                    ></i>
                    <i
                      className='fa-solid fa-arrows-left-right text-white'
                      style={{
                        fontSize: '0.8rem',
                        position: 'absolute',
                        top: '60%',
                        left: '50%',
                        transform: 'translate(-50%, -50%)',
                      }}
                    ></i>
                  </div>
                  {intl.formatMessage({id: 'SCHEDULE.TIMETABLE.AI.SELECT_DURATION'})}
                  <span className='text-danger ms-1'>*</span>
                </Card.Title>
                <Button
                  className='btn btn-icon btn-light-primary btn-sm'
                  onClick={() => setShowAddDurationModal(true)}
                  title='Add Duration'
                >
                  <i className='fa-solid fa-plus'></i>
                </Button>
              </Card.Header>
              <Card.Body className='pt-3 pb-0'>
                {loadingDurations ? (
                  <div className='d-flex justify-content-center py-5'>
                    <Spinner color='primary' />
                  </div>
                ) : durations.length === 0 ? (
                  <div className='alert alert-info'>
                    {intl.formatMessage({id: 'SCHEDULE.TIMETABLE.AI.NO_DURATIONS_FOR_LEVEL'})}
                  </div>
                ) : (
                  <div className='d-flex flex-column'>
                    {durations.map((duration) => (
                      <div
                        key={`duration-${duration.id}-${animationKeys.term}`}
                        className='d-flex mb-3 duration-item-container'
                      >
                        <Button
                          className={`flex-grow-1 me-2 ${
                            selectedDurationId === duration.id ? 'btn-primary' : 'btn-light-primary'
                          }`}
                          onClick={() => handleDurationSelection(duration.id)}
                          style={{padding: '0.25rem 0.5rem'}}
                        >
                          {duration.period}
                          <br />
                          <small style={{fontSize: '10.5px'}}>
                            ({duration.start_date} to {duration.end_date})
                          </small>
                        </Button>
                        <Button
                          className='btn timetable-edit-btn btn-icon me-2'
                          onClick={(e) => {
                            e.stopPropagation()
                            handleEditDuration(duration)
                          }}
                          title={intl.formatMessage({id: 'GENERAL.UPDATE'})}
                          style={{
                            height: '60px',
                            minHeight: '60px',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                          }}
                        >
                          <i className='fas fa-pen' style={{fontSize: '15px'}}></i>
                        </Button>
                        <Button
                          className='btn timetable-delete-btn btn-icon me-0'
                          onClick={(e) => {
                            e.stopPropagation()
                            handleDeleteDuration(duration.id)
                          }}
                          title={intl.formatMessage({id: 'GENERAL.DELETE'})}
                          style={{
                            height: '60px',
                            minHeight: '60px',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                          }}
                        >
                          <i className='fa-solid fa-trash' style={{fontSize: '15px'}}></i>
                        </Button>
                      </div>
                    ))}
                  </div>
                )}
              </Card.Body>
            </Card>
          </Col>
        )}{' '}
        {/* Version Selection Card (only show if duration is selected) */}
        {selectedBranchId && selectedLevelId && selectedDurationId && (
          <Col xl={3}>
            <Card className='card-xl-stretch mb-xl-8'>
              <Card.Header className='border-0 pt-5 d-flex justify-content-between'>
                <Card.Title as='h3' className='d-flex align-items-center'>
                  <i
                    className='fa-solid fa-folder-tree text-primary me-3'
                    style={{fontSize: '1.5rem'}}
                  ></i>
                  {intl.formatMessage({id: 'SCHEDULE.TIMETABLE.AI.SELECT_VERSION'})}
                  <span className='text-danger ms-1'>*</span>
                </Card.Title>
                <Button
                  className='btn btn-icon btn-light-primary btn-sm'
                  onClick={() => {
                    // Navigate to Timetable.tsx interface where user can configure constraints
                    navigate('/institute/schedule/timetable/constraints')
                  }}
                  title={intl.formatMessage({id: 'SCHEDULE.TIMETABLE.AI.ADD_VERSION'})}
                  disabled={isVersionSelected}
                >
                  <i className='fa-solid fa-plus'></i>
                </Button>
              </Card.Header>
              <Card.Body className='pt-3 pb-0'>
                {loadingVersions ? (
                  <div className='d-flex justify-content-center py-5'>
                    <Spinner color='primary' />
                  </div>
                ) : versions.length === 0 ? (
                  <div className='alert alert-info'>
                    {intl.formatMessage({id: 'SCHEDULE.TIMETABLE.AI.NO_VERSIONS_FOR_DURATION'})}
                  </div>
                ) : (
                  <div className='d-flex flex-column'>
                    {versions.map((version) => (
                      <div
                        key={`version-${version.id}-${animationKeys.version}`}
                        className='d-flex mb-3 version-item-container'
                      >
                        <Button
                          className={`flex-grow-1 me-2 ${
                            version.active === 1
                              ? 'btn-success'
                              : selectedVersionId === version.id && isVersionSelected
                                ? 'btn-warning'
                                : selectedVersionId === version.id
                                  ? 'btn-primary'
                                  : 'btn-light-primary'
                          }`}
                          onClick={() => handleVersionSelection(version.id)}
                          disabled={isVersionSelected && selectedVersionId !== version.id}
                        >
                          <div className='d-flex justify-content-center align-items-center w-100'>
                            <div
                              className='fw-bold'
                              style={{
                                color: version.active === 1 ? 'white' : '',
                                fontSize: '1.2rem',
                              }}
                            >
                              V{version.version_number}
                              {selectedVersionId === version.id && isVersionSelected && (
                                <div style={{fontSize: '0.7rem', marginTop: '2px'}}>Viewing...</div>
                              )}
                            </div>
                          </div>
                        </Button>
                        <Button
                          className={`btn btn-icon btn-sm me-0 ${
                            version.active === 1 ? 'btn-success' : 'btn-primary'
                          }`}
                          onClick={(e) => {
                            e.stopPropagation()
                            handleActivateVersion(version.id)
                          }}
                          title={
                            version.active === 1 ? 'Deactivate Timetable' : 'Activate Timetable'
                          }
                          style={{
                            backgroundColor: version.active === 1 ? '#198754' : '',
                            borderColor: version.active === 1 ? '#198754' : '',
                          }}
                          disabled={isVersionSelected}
                        >
                          <i className='fa-solid fa-power-off' style={{color: 'white'}}></i>
                        </Button>
                      </div>
                    ))}
                  </div>
                )}
              </Card.Body>
            </Card>
          </Col>
        )}{' '}
      </Row>{' '}
      {/* Level creation modal */}
      <AddLevelModal
        show={showAddLevelModal}
        onClose={() => setShowAddLevelModal(false)}
        onSuccess={() => selectedBranchId && fetchLevels(selectedBranchId)}
        branchId={selectedBranchId}
      />
      {/* Level edit modal */}
      <AddLevelModal
        show={showEditLevelModal}
        onClose={() => {
          setShowEditLevelModal(false)
          setLevelToEdit(null)
        }}
        onSuccess={() => {
          if (selectedBranchId) fetchLevels(selectedBranchId)
          setLevelToEdit(null)
        }}
        branchId={selectedBranchId}
        levelToEdit={levelToEdit}
      />
      {/* Duration creation modal */}
      <AddDurationModal
        show={showAddDurationModal}
        onClose={() => setShowAddDurationModal(false)}
        onSuccess={() => selectedLevelId && fetchDurations(selectedLevelId)}
        levelId={selectedLevelId}
      />
      {/* Duration edit modal */}
      <UpdateDurationModal
        show={showEditDurationModal}
        onClose={() => {
          setShowEditDurationModal(false)
          setDurationToEdit(null)
        }}
        onSuccess={() => {
          if (selectedLevelId) fetchDurations(selectedLevelId)
          setDurationToEdit(null)
        }}
        levelId={selectedLevelId}
        durationToEdit={durationToEdit}
      />
      {/* Activate Timetable Modal */}
      <ActivateTimetableModal
        show={showActivateTimetableModal}
        onClose={() => {
          setShowActivateTimetableModal(false)
          setVersionToActivate(null)
        }}
        onConfirm={handleActivationConfirm}
        selectedBranch={branches.find((b) => b.id === selectedBranchId)}
        selectedLevel={levels.find((l) => l.id === selectedLevelId)}
        selectedDuration={durations.find((d) => d.id === selectedDurationId)}
        version={versionToActivate}
      />
      {/* Deactivate Timetable Modal */}
      <DeactivateTimetableModal
        show={showDeactivateTimetableModal}
        onClose={() => {
          setShowDeactivateTimetableModal(false)
          setVersionToDeactivate(null)
        }}
        onConfirm={handleDeactivationConfirm}
        selectedBranch={branches.find((b) => b.id === selectedBranchId)}
        selectedLevel={levels.find((l) => l.id === selectedLevelId)}
        selectedDuration={durations.find((d) => d.id === selectedDurationId)}
        version={versionToDeactivate}
      />
    </div>
  )
}

export default AITimetable
