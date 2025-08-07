import Spinner from 'common/components/Spinner'
import {useEffect, useRef, useState} from 'react'
import {Modal} from 'react-bootstrap'
import {useIntl} from 'react-intl'
import {useDispatch, useSelector} from 'react-redux'
import {toast} from 'react-toastify'
import {RootState} from 'setup'
import {requestTimetable} from 'setup/redux/Actions/Timetable/timetable'

interface StatusQueueProps {
  show: boolean
  onHide: () => void
  setShowProgressModal: (show: boolean) => void
  selectedModel: any
}

const StatusQueue = ({show, onHide, setShowProgressModal, selectedModel}: StatusQueueProps) => {
  const [queueStatus, setQueueStatus] = useState<any>(null)
  const [isLoading, setIsLoading] = useState(false)
  const [initialRequestSent, setInitialRequestSent] = useState(false)
  const pollingInterval = useRef<any>(null)
  const dispatch = useDispatch()
  const intl = useIntl()

  // Get selected level and duration IDs from Redux
  const selectedLevelId = useSelector<RootState>((state) => state.mainReducer.selectedLevelId) as
    | number
    | null
  const selectedDurationId = useSelector<RootState>(
    (state) => state.mainReducer.selectedDurationId
  ) as number | null

  // Function to fetch queue status
  const fetchQueueStatus = () => {
    setIsLoading(true)

    const onSuccess = (res: any) => {
      setIsLoading(false)
      // Get queue status from response
      if (res?.result?.length > 0) {
        const queueData = res.result[0]
        setQueueStatus(queueData)

        // If queue number is 1, clear polling interval, close this modal after 3 seconds and show progress chart
        if (queueData.queueNumber === 1) {
          if (pollingInterval.current) {
            clearInterval(pollingInterval.current)
            pollingInterval.current = null
          }

          setTimeout(() => {
            onHide()
            setShowProgressModal(true)
          }, 3000)
        }
      } else {
        // Handle case where no queue data is returned
        if (pollingInterval.current) {
          clearInterval(pollingInterval.current)
          pollingInterval.current = null
        }
        toast.error(intl.formatMessage({id: 'GENERAL.SOMETHING_WENT_WRONG'}))
        onHide()
      }
    }

    const onFailure = (err: any) => {
      setIsLoading(false)
      console.error('Failed to fetch queue status', err)
      // Don't show error for polling failures to avoid spamming the user
      // Only clear interval and close modal on critical failures
      if (!initialRequestSent) {
        toast.error(intl.formatMessage({id: err?.message || 'GENERAL.SOMETHING_WENT_WRONG'}))
        onHide()
      }
    } // Call the requestTimetable API with level_id, durationId, and model parameter
    const payload = {
      level_id: selectedLevelId,
      durationId: selectedDurationId,
      model: selectedModel,
    }
    dispatch(requestTimetable(payload, onSuccess, onFailure))
  }

  // Initial fetch and polling setup
  useEffect(() => {
    if (show) {
      // Initial fetch
      fetchQueueStatus()
      setInitialRequestSent(true)

      // Set up polling every 5 seconds
      pollingInterval.current = setInterval(() => {
        fetchQueueStatus()
      }, 5000)
    }

    // Cleanup function
    return () => {
      if (pollingInterval.current) {
        clearInterval(pollingInterval.current)
        pollingInterval.current = null
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [show])

  return (
    <Modal
      show={show}
      onHide={() => {
        // Clear polling interval when modal is closed
        if (pollingInterval.current) {
          clearInterval(pollingInterval.current)
          pollingInterval.current = null
        }
        onHide()
      }}
      centered
      size='lg'
      backdrop='static' // Prevent closing by clicking outside
      keyboard={false} // Prevent closing by pressing ESC
    >
      <Modal.Header closeButton>
        <Modal.Title style={{fontSize: '20px', fontWeight: '600'}}>
          Timetable Generation Progress Queue
        </Modal.Title>
      </Modal.Header>
      <Modal.Body className='py-8'>
        <div className='d-flex flex-column align-items-center'>
          <Spinner color='primary' />
          <div className='mt-8 text-center'>
            <h4 className='mb-4'>
              {intl.formatMessage({id: 'SCHEDULE.TIMETABLE.STATUS_QUEUE_TITLE'})}
            </h4>
            {isLoading && !queueStatus && (
              <p className='text-muted fs-3'>
                {intl.formatMessage({id: 'SCHEDULE.TIMETABLE.STATUS_QUEUE_INITIALIZING'})}
              </p>
            )}
            {queueStatus && (
              <div className='mb-4'>
                <h5 className='fw-bold'>
                  {intl.formatMessage({id: 'SCHEDULE.TIMETABLE.STATUS_QUEUE_POSITION'})}
                  <span className='text-primary'>{queueStatus.queueNumber}</span>
                </h5>
                {queueStatus.queueNumber === 1 ? (
                  <p className='text-success fs-5'>
                    {intl.formatMessage({id: 'SCHEDULE.TIMETABLE.STATUS_QUEUE_PROCESSING'})}
                  </p>
                ) : (
                  <p className='text-warning fs-5'>
                    {intl.formatMessage({id: 'SCHEDULE.TIMETABLE.STATUS_QUEUE_WAITING'})}
                  </p>
                )}
              </div>
            )}
            {queueStatus && (
              <p className='text-muted fs-3'>
                {intl.formatMessage({id: 'SCHEDULE.TIMETABLE.STATUS_QUEUE_WAITING_MESSAGE'})}
              </p>
            )}
          </div>
        </div>
      </Modal.Body>
    </Modal>
  )
}

export default StatusQueue
