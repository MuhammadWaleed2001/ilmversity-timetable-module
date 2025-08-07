import Spinner from 'common/components/Spinner'
import React, {useEffect, useState} from 'react'
import {Button, Col, Form, Modal, Row} from 'react-bootstrap'
import {useIntl} from 'react-intl'
import {useDispatch, useSelector} from 'react-redux'
import {toast} from 'react-toastify'
import {RootState} from 'setup'
import {generatePrompt, validateTimetableV2} from 'setup/redux/Actions/Timetable/timetable'

import {KTSVG} from '_metronic/helpers'

import TimetableReport from './TimetableReport'

interface PromptGenerationModalProps {
  show: boolean
  onHide: () => void
}

const CardTitle = ({children}: {children: React.ReactNode}) => (
  <h3 className='card-title fw-bold fs-4 mb-4'>{children}</h3>
)

const PromptGenerationModal: React.FC<PromptGenerationModalProps> = ({show, onHide}) => {
  const [promptText1, setPromptText1] = useState('')
  const [promptText2, setPromptText2] = useState('')
  const [loading, setLoading] = useState(false)
  const [validating, setValidating] = useState(false)
  const [showReportModal, setShowReportModal] = useState(false)
  const [apiReportData, setApiReportData] = useState(null)
  const intl = useIntl()
  const dispatch = useDispatch()

  // Get selected IDs from Redux
  const selectedLevelId = useSelector<RootState>((state) => state.mainReducer.selectedLevelId) as
    | number
    | null
  const selectedDurationId = useSelector<RootState>(
    (state) => state.mainReducer.selectedDurationId
  ) as number | null
  const selectedVersionId = useSelector<RootState>(
    (state) => state.mainReducer.selectedVersionId
  ) as number | null

  const fetchPromptText = () => {
    setLoading(true)
    const onSuccess = (res: any) => {
      // The expected API response format is:
      // {
      //   "statusCode": 200,
      //   "message": "Success",
      //   "error": false,
      //   "data": {
      //     "id": 1497,
      //     "requestId": 168,
      //     "status": 2,
      //     "createdAt": "2025-04-09T09:06:28.000Z",
      //     "prompt": "..."
      //   }
      // }

      try {
        if (res?.statusCode === 200 && res?.data?.prompt) {
          setPromptText1(res.data.prompt)
        } else if (res?.data?.prompt) {
          setPromptText1(res.data.prompt)
        } else if (res?.result && res.result.length > 0) {
          // Handle the format seen in the screenshot where prompt is inside result[0]
          if (typeof res.result === 'string') {
            setPromptText1(res.result)
          } else if (Array.isArray(res.result) && res.result[0]) {
            setPromptText1(res.result[0])
          } else if (res.result.prompt) {
            setPromptText1(res.result.prompt)
          } else {
            setPromptText1(JSON.stringify(res.result))
          }
        } else if (typeof res === 'string') {
          setPromptText1(res)
        } else if (res?.prompt) {
          setPromptText1(res.prompt)
        } else if (res?.result) {
          // Handle object format with result key
          setPromptText1(JSON.stringify(res.result))
        } else {
          console.error('Unable to extract prompt from response:', res)
          toast.error(intl.formatMessage({id: 'GENERAL.SOMETHING_WENT_WRONG'}))
        }
      } catch (error) {
        console.error('Error processing response:', error)
        toast.error(intl.formatMessage({id: 'GENERAL.SOMETHING_WENT_WRONG'}))
      } finally {
        setLoading(false)
      }
    }

    const onFailure = (err: any) => {
      console.error('API Error:', JSON.stringify(err))
      try {
        if (err?.statusCode === 200 && err?.data?.prompt) {
          setPromptText1(err.data.prompt)
        } else if (err?.data?.prompt) {
          setPromptText1(err.data.prompt)
        } else if (err?.prompt) {
          setPromptText1(err.prompt)
        } else {
          toast.error(intl.formatMessage({id: 'GENERAL.SOMETHING_WENT_WRONG'}))
        }
      } catch (error) {
        console.error('Error processing error response:', error)
        toast.error(intl.formatMessage({id: 'GENERAL.SOMETHING_WENT_WRONG'}))
      } finally {
        setLoading(false)
      }
    }

    dispatch(generatePrompt(onSuccess, onFailure))
  }

  useEffect(() => {
    if (show) {
      fetchPromptText()
      setShowReportModal(false)
      setApiReportData(null)
    }
  }, [show])

  useEffect(() => {
    if (!show) {
      setPromptText2('')
      setShowReportModal(false)
      setApiReportData(null)
    }
  }, [show])

  const handleModalClose = () => {
    setPromptText2('')
    setShowReportModal(false)
    setApiReportData(null)
    onHide()
  }

  const handleCopy = (text: string) => {
    navigator.clipboard
      .writeText(text)
      .then(() => {
        toast.success(intl.formatMessage({id: 'SCHEDULE.TIMETABLE.PROMPT_COPIED'}))
      })
      .catch(() => {
        toast.error(intl.formatMessage({id: 'SCHEDULE.TIMETABLE.PROMPT_COPY_FAILED'}))
      })
  }

  const handlePaste = async () => {
    try {
      const text = await navigator.clipboard.readText()
      setPromptText2(text)
      toast.success(intl.formatMessage({id: 'SCHEDULE.TIMETABLE.PROMPT_PASTED'}))
    } catch {
      toast.error(intl.formatMessage({id: 'SCHEDULE.TIMETABLE.PROMPT_PASTE_FAILED'}))
    }
  }

  const handleChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setPromptText2(e.target.value)
  }

  const handleTextareaPaste = () => {
    toast.success(intl.formatMessage({id: 'SCHEDULE.TIMETABLE.PROMPT_PASTED'}))
  }

  const handleValidatePrompt = () => {
    if (promptText2.trim() === '') {
      toast.error(intl.formatMessage({id: 'SCHEDULE.TIMETABLE.PROMPT_RESPONSE_EMPTY'}))
      return
    }
    setValidating(true)

    const onSuccess = (reportData: any) => {
      setValidating(false)
      setApiReportData(reportData)
      setShowReportModal(true)
      toast.success(intl.formatMessage({id: 'SCHEDULE.TIMETABLE.PROMPT_VALIDATED'}))
    }

    const onFailure = (err: any) => {
      setValidating(false)
      console.error('Validation API Error:', err)
      toast.error(
        err?.response?.data?.message || intl.formatMessage({id: 'GENERAL.SOMETHING_WENT_WRONG'})
      )
    }

    // Try to parse the JSON from the textarea
    try {
      // Parse the JSON data
      const parsedData = JSON.parse(promptText2.trim())

      // Determine the schedule array based on the parsed data structure
      let scheduleArray = null
      if (Array.isArray(parsedData)) {
        // Handle case where the pasted text is directly the schedule array: [...]
        scheduleArray = parsedData
      } else if (parsedData && parsedData.schedule && Array.isArray(parsedData.schedule)) {
        // Handle case where the pasted text is an object containing the schedule array: { "schedule": [...] }
        scheduleArray = parsedData.schedule
      }

      // Check if we successfully found a non-empty schedule array
      if (!scheduleArray || scheduleArray.length === 0) {
        setValidating(false)
        toast.error(
          'Invalid schedule format. The JSON should be an array of schedule items or an object containing a non-empty "schedule" array.'
        )
        return
      }

      // Format the data according to what the API expects
      const payload = {
        schedule: scheduleArray, // Use the extracted array
        validateOnly: false, // <-- Set to false for validation from prompt modal
        ...(selectedLevelId && {level_id: selectedLevelId}),
        ...(selectedDurationId && {duration_id: selectedDurationId}),
        ...(selectedVersionId && {version_id: selectedVersionId}),
      }

      // Dispatch with the formatted payload
      dispatch(validateTimetableV2(payload, onSuccess, onFailure))
    } catch (error) {
      setValidating(false)
      console.error('Error parsing JSON:', error)
      toast.error('Invalid JSON format. Please check your input and try again.')
    }
  }

  return (
    <>
      <Modal
        centered
        show={show && !showReportModal}
        onHide={handleModalClose}
        size='xl'
        dialogClassName='modal-90w'
        style={{maxWidth: '98%', margin: '1rem auto'}}
      >
        <Modal.Header closeButton>
          <Modal.Title style={{fontSize: '20px', fontWeight: '600'}}>
            {intl.formatMessage({id: 'SCHEDULE.TIMETABLE.GENERATED_PROMPT_HEADING'})}
          </Modal.Title>
        </Modal.Header>
        <Modal.Body className='p-8'>
          <Row className='g-8'>
            <Col md={6}>
              <CardTitle>{intl.formatMessage({id: 'SCHEDULE.TIMETABLE.PROMPT_HEADING'})}</CardTitle>
              <Form.Group className='position-relative'>
                <div className='position-relative'>
                  {loading ? (
                    <div
                      className='d-flex justify-content-center align-items-center'
                      style={{minHeight: '400px'}}
                    >
                      <Spinner color='primary' />
                    </div>
                  ) : (
                    <Form.Control
                      as='textarea'
                      rows={18}
                      value={promptText1}
                      readOnly
                      className='mb-2'
                      style={{
                        paddingRight: '40px',
                        resize: 'none',
                        fontSize: '14px',
                        lineHeight: '1.6',
                        minHeight: '400px',
                        fontWeight: '300',
                      }}
                    />
                  )}
                  {!loading && (
                    <div
                      className='position-absolute'
                      style={{
                        top: '10px',
                        right: '25px',
                        cursor: 'pointer',
                        background: '#f5f8fa',
                        padding: '6px',
                        borderRadius: '4px',
                        boxShadow: '0 0 5px rgba(0,0,0,0.1)',
                        border: '1px solid #e4e6ef',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        zIndex: 2,
                      }}
                      onClick={() => handleCopy(promptText1)}
                      title={intl.formatMessage({id: 'SCHEDULE.TIMETABLE.PROMPT_COPY_CLIPBOARD'})}
                    >
                      <KTSVG
                        path='/media/icons/duotune/general/gen054.svg'
                        className='svg-icon svg-icon-2 svg-icon-primary'
                      />
                    </div>
                  )}
                </div>
              </Form.Group>
            </Col>
            <Col md={6}>
              <CardTitle>
                {intl.formatMessage({id: 'SCHEDULE.TIMETABLE.RESPONSE_HEADING'})}
              </CardTitle>
              <Form.Group className='position-relative'>
                <div className='position-relative'>
                  <Form.Control
                    as='textarea'
                    rows={18}
                    value={promptText2}
                    onChange={handleChange}
                    onPaste={handleTextareaPaste}
                    className='mb-2'
                    placeholder={intl.formatMessage({
                      id: 'SCHEDULE.TIMETABLE.PROMPT_RESPONSE_PLACEHOLDER',
                    })}
                    style={{
                      paddingRight: '40px',
                      resize: 'none',
                      fontSize: '14px',
                      lineHeight: '1.6',
                      minHeight: '400px',
                      fontWeight: '300',
                    }}
                  />
                  <div
                    className='position-absolute'
                    style={{
                      top: '10px',
                      right: '25px',
                      cursor: 'pointer',
                      background: '#f5f8fa',
                      padding: '6px',
                      borderRadius: '4px',
                      boxShadow: '0 0 5px rgba(0,0,0,0.1)',
                      border: '1px solid #e4e6ef',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      zIndex: 2,
                    }}
                    onClick={handlePaste}
                    title={intl.formatMessage({id: 'SCHEDULE.TIMETABLE.PROMPT_PASTE_CLIPBOARD'})}
                  >
                    <KTSVG
                      path='/media/icons/duotune/general/gen055.svg'
                      className='svg-icon svg-icon-2 svg-icon-primary'
                    />
                  </div>
                </div>
              </Form.Group>
              <Button
                variant='primary'
                className='mt-4 float-end btn-sm'
                onClick={handleValidatePrompt}
                disabled={validating || loading}
              >
                {validating ? (
                  <>
                    <span
                      className='spinner-border spinner-border-sm me-2'
                      role='status'
                      aria-hidden='true'
                    ></span>
                    {intl.formatMessage({id: 'SCHEDULE.TIMETABLE.PROMPT_VALIDATING'})}
                  </>
                ) : (
                  intl.formatMessage({id: 'SCHEDULE.TIMETABLE.VALIDATE_RESPONSE'})
                )}
              </Button>
            </Col>
          </Row>
        </Modal.Body>
      </Modal>

      {apiReportData && (
        <TimetableReport
          show={showReportModal}
          onHide={() => {
            setShowReportModal(false)
            setApiReportData(null)
            handleModalClose()
          }}
          initialReportData={apiReportData}
        />
      )}
    </>
  )
}

export default PromptGenerationModal
