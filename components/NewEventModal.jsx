/* eslint-disable @typescript-eslint/no-unused-vars */
/* eslint-disable react/prop-types */
import React, {useState, useEffect} from 'react'
import {Modal, Form, Button} from 'react-bootstrap'
import {useDispatch} from 'react-redux'
import {toast} from 'react-toastify'
import {Formik, Form as FormikForm} from 'formik'
import {useIntl} from 'react-intl'
import CustomSelect from 'common/components/CustomSelect'
import CustomAsyncSelect from 'common/components/CustomAsyncSelect'
import {getTeacherList} from 'setup/redux/Actions/School/Teacher/teacher'
import {getClasses} from 'setup/redux/Actions/Class/class'
import {getSubjects} from 'setup/redux/Actions/Subject/subject'
import Spinner from 'common/components/Spinner'
import {dayMapping} from './utils'

const NewEventModal = ({show, onHide, initialData, onSave}) => {
  const dispatch = useDispatch()
  const intl = useIntl()
  const [loading, setLoading] = useState(false)
  const [classes, setClasses] = useState([])
  const [subjects, setSubjects] = useState([])
  const [formInitialValues, setFormInitialValues] = useState({
    startTime: '',
    endTime: '',
    subjectId: '',
    teacherId: '',
    classId: '',
    day: 1,
  })

  // Create day options from dayMapping
  const dayOptions = Object.entries(dayMapping).map(([value, label]) => ({
    value: Number(value),
    label,
  }))

  useEffect(() => {
    if (show && initialData) {
      // Format the time properly if provided (ensuring HH:MM format)
      const formatTimeString = (timeStr) => {
        if (!timeStr) return ''

        // If it already has proper HH:MM format, return as is
        if (/^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/.test(timeStr)) {
          return timeStr
        }

        // Parse time and format correctly
        const timeParts = timeStr.match(/(\d+)(?::(\d+))?(?:\s*(am|pm))?/i)
        if (!timeParts) return ''

        let hours = parseInt(timeParts[1], 10)
        const minutes = timeParts[2] ? parseInt(timeParts[2], 10) : 0
        const period = timeParts[3] ? timeParts[3].toLowerCase() : null

        // Convert to 24-hour format if AM/PM is specified
        if (period === 'pm' && hours < 12) hours += 12
        if (period === 'am' && hours === 12) hours = 0

        // Format to HH:MM
        return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}`
      }

      setFormInitialValues({
        startTime: formatTimeString(initialData.startTime) || '',
        endTime: formatTimeString(initialData.endTime) || '',
        subjectId: initialData.subjectId || '',
        teacherId: initialData.teacherId || '',
        classId: initialData.classId || '',
        day: initialData.day || 1,
      })
      loadData()
    }
  }, [show, initialData])

  const loadData = () => {
    loadClasses()
    loadSubjects()
  }

  const loadClasses = () => {
    const onSuccess = (res) => {
      setClasses(
        res.result.data.map((item) => ({
          label: `${item.name} (${item.branch_name})`,
          value: item.id,
        }))
      )
    }
    dispatch(getClasses({}, onSuccess))
  }

  const loadSubjects = () => {
    const onSuccess = (res) => {
      setSubjects(
        res.result.data.map((subject) => ({
          label: `${subject.name} (${subject.class_name})`,
          value: subject.id,
        }))
      )
    }
    dispatch(getSubjects({}, onSuccess))
  }

  const handleSubmit = (values, {setSubmitting}) => {
    setLoading(true)

    if (
      !values.startTime ||
      !values.endTime ||
      !values.subjectId ||
      !values.teacherId ||
      !values.classId
    ) {
      toast.error(intl.formatMessage({id: 'PLEASE_FILL_REQUIRED_FIELDS'}))
      setLoading(false)
      setSubmitting(false)
      return
    }
    
    // Find the selected options to include their display names
    const selectedSubject = subjects.find(item => item.value === values.subjectId)
    const selectedClass = classes.find(item => item.value === values.classId)
    
    // Get the teacher name from the form or display field if available
    let teacherName = values.teacherName || ''
    const teacherField = document.querySelector('[name="teacherId"]')
    if (teacherField && teacherField.parentElement) {
      const displayElement = teacherField.parentElement.querySelector('.css-1dimb5e-singleValue')
      if (displayElement) {
        teacherName = displayElement.textContent
      }
    }
    
    // Get room name from initial data if available
    let roomName = 'Default Room'
    if (initialData && initialData.roomId) {
      // If the room is being used as a row or column header, use that as the room name
      if (typeof initialData.roomId === 'string' && initialData.roomId !== 'null') {
        roomName = initialData.roomId
      }
    }

    // Prepare the enhanced event data with display names
    const enhancedValues = {
      ...values,
      subjectName: selectedSubject ? selectedSubject.label : 'Unknown Subject',
      className: selectedClass ? selectedClass.label : 'Unknown Class',
      teacherName: teacherName,
      roomName: roomName
    }

    // Call the onSave function passed from parent component
    const result = onSave(enhancedValues)
    
    // Reset the loading state
    setLoading(false)
    setSubmitting(false)
  }

  return (
    <Modal show={show} onHide={onHide} centered>
      <Modal.Header closeButton>
        <Modal.Title>{intl.formatMessage({id: 'SCHEDULE.TIMETABLE_ADD_NEW_CLASS'})}</Modal.Title>
      </Modal.Header>
      <Modal.Body>
        <Formik initialValues={formInitialValues} enableReinitialize={true} onSubmit={handleSubmit}>
          {({values, setFieldValue, isSubmitting}) => (
            <FormikForm>
              <Form.Group className='mb-3'>
                <Form.Label>{intl.formatMessage({ id: "TIMETABLE.DAY_TITLE"})}</Form.Label>
                <CustomSelect
                  name='day'
                  options={dayOptions}
                  value={dayOptions.find((d) => d.value === values.day) || dayOptions[0]}
                  onChange={(selected) => setFieldValue('day', selected.value)}
                  required
                />
              </Form.Group>

              <Form.Group className='mb-3'>
                <Form.Label>{intl.formatMessage({ id: "TIMETABLE.START_TIME_TITLE"})}</Form.Label>
                <Form.Control
                  type='time'
                  name='startTime'
                  value={values.startTime}
                  onChange={(e) => setFieldValue('startTime', e.target.value)}
                  required
                />
              </Form.Group>

              <Form.Group className='mb-3'>
                <Form.Label>{intl.formatMessage({ id: "TIMETABLE.END_TIME_TITLE" })}</Form.Label>
                <Form.Control
                  type='time'
                  name='endTime'
                  value={values.endTime}
                  onChange={(e) => setFieldValue('endTime', e.target.value)}
                  required
                />
              </Form.Group>

              <Form.Group className='mb-3'>
                <CustomSelect
                  name='classId'
                  label={intl.formatMessage({ id: "TIMETABLE.CLASS_TITLE"})}
                  options={classes}
                  onChange={(selected) => setFieldValue('classId', selected.value)}
                  required
                />
              </Form.Group>

              <Form.Group className='mb-3'>
                <CustomSelect
                  name='subjectId'
                  label={intl.formatMessage({ id: "TIMETABLE.SUBJECT_TITLE"})}
                  options={subjects}
                  onChange={(selected) => setFieldValue('subjectId', selected.value)}
                  required
                />
              </Form.Group>

              <Form.Group className='mb-3'>
                <CustomAsyncSelect
                  name='teacherId'
                  label={intl.formatMessage({ id: "TIMETABLE.TEACHER_TITLE"})}
                  searchBy='full_name'
                  valueSelector='id'
                  onLoadAndSearch={(params, onSuccess) =>
                    dispatch(getTeacherList(params, onSuccess))
                  }
                  optionFormatter={(res) =>
                    res.result.data.map((teacher) => ({
                      label: `${teacher.firstName} ${teacher.lastName} (${teacher.level})`,
                      value: teacher.id,
                    }))
                  }
                  onChange={(selected) => setFieldValue('teacherId', selected.value)}
                  required
                />
              </Form.Group>

              <div className='d-flex justify-content-end gap-2'>
                <Button variant='secondary' onClick={onHide} disabled={loading || isSubmitting}>
                  {intl.formatMessage({id: 'GENERAL.CLOSE'})}
                </Button>
                <Button variant='primary' type='submit' disabled={loading || isSubmitting}>
                  {loading || isSubmitting ? (
                    <>
                      <Spinner size='sm' type='border' color='light' />
                      <span className='ms-1'>{intl.formatMessage({id: 'GENERAL.SAVING'})}</span>
                    </>
                  ) : (
                    intl.formatMessage({id: 'GENERAL.SAVE'})
                  )}
                </Button>
              </div>
            </FormikForm>
          )}
        </Formik>
      </Modal.Body>
    </Modal>
  )
}

export default NewEventModal