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

const EditEventModal = ({show, onHide, eventData, onSave}) => {
  const dispatch = useDispatch()
  const intl = useIntl()
  const [loading, setLoading] = useState(false)
  const [classes, setClasses] = useState([])
  const [subjects, setSubjects] = useState([])
  const [formInitialValues, setFormInitialValues] = useState({
    id: '',
    startTime: '',
    endTime: '',
    subjectId: '',
    teacherId: '',
    classId: '',
    day: 1,
  })
  // State to store the default teacher option
  const [defaultTeacherOption, setDefaultTeacherOption] = useState(null)

  // Create day options from dayMapping
  const dayOptions = Object.entries(dayMapping).map(([value, label]) => ({
    value: Number(value),
    label,
  }))

  useEffect(() => {
    if (show && eventData) {
      // Set initial form values from the existing event data
      setFormInitialValues({
        id: eventData.id || '',
        startTime: eventData.startTime || '',
        endTime: eventData.endTime || '',
        subjectId: eventData.subjectId || '',
        teacherId: eventData.teacher_id || '',
        classId: eventData.classId || '',
        roomId: eventData.roomId || '',
        day: Number(eventData.day) || 1, // Ensure day is a number
      })

      // Create default teacher option if teacher name is available
      if (eventData.teacherName && eventData.teacher_id) {
        setDefaultTeacherOption({
          label: eventData.teacherName,
          value: eventData.teacher_id,
        })
      } else {
        setDefaultTeacherOption(null)
      }

      loadData()
    }
  }, [show, eventData])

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
    
    // Get the teacher name
    let teacherName = defaultTeacherOption?.label || ''
    
    // Prepare the data to save with proper display names for the buffer
    const dataToSave = {
      ...values,
      update: true, // Flag to indicate this is an update operation
      // Add display names for the buffer view
      subjectName: selectedSubject ? selectedSubject.label : eventData.subjectName || 'Unknown Subject',
      className: selectedClass ? selectedClass.label : eventData.className || 'Unknown Class',
      teacherName: teacherName || eventData.teacherName || 'Unknown Teacher',
      roomName: eventData.roomName || 'Default Room',
    }

    // Call the parent's onSave function
    onSave(dataToSave)
    
    // The modal will be hidden by the parent component after adding to the pending changes buffer
  }

  return (
    <Modal show={show} onHide={onHide} centered>
      <Modal.Header closeButton>
        <Modal.Title>{intl.formatMessage({id: 'SCHEDULE.TIMETABLE_EDIT_CLASS_SCHEDULE'})}</Modal.Title>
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
                  value={dayOptions.find((d) => d.value === Number(values.day)) || dayOptions[0]}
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
                  value={classes.find((c) => c.value === values.classId) || null}
                  onChange={(selected) => setFieldValue('classId', selected.value)}
                  required
                />
              </Form.Group>

              <Form.Group className='mb-3'>
                <CustomSelect
                  name='subjectId'
                  label={intl.formatMessage({ id: "TIMETABLE.SUBJECT_TITLE"})}
                  options={subjects}
                  value={subjects.find((s) => s.value === values.subjectId) || null}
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
                  defaultValue={values.teacherId}
                  defaultOptions={defaultTeacherOption ? [defaultTeacherOption] : []}
                  value={defaultTeacherOption}
                  onLoadAndSearch={(params, onSuccess, onFailure) =>
                    dispatch(getTeacherList(params, onSuccess, onFailure))
                  }
                  optionFormatter={(res) =>
                    res.result.data.map((teacher) => ({
                      label:
                        teacher.full_name ||
                        `${teacher.firstName || ''} ${teacher.lastName || ''}`.trim(),
                      value: teacher.id,
                    }))
                  }
                  onChange={(selected) => {
                    setFieldValue('teacherId', selected.value)
                    // Update defaultTeacherOption to show the selected name
                    setDefaultTeacherOption({
                      label: selected.label,
                      value: selected.value,
                    })
                  }}
                  required
                />
              </Form.Group>

              <div className='d-flex justify-content-end gap-2'>
                <Button variant='secondary' onClick={onHide}>
                  {intl.formatMessage({ id: "GENERAL.CANCEL"})}
                </Button>
                <Button variant='primary' type='submit' disabled={loading || isSubmitting}>
                  {loading || isSubmitting ? (
                    <>
                      <Spinner size='sm' type='border' color='light' />
                      <span className='ms-1'>{intl.formatMessage({ id: "GENERAL.UPDATING"})}</span>
                    </>
                  ) : (
                    intl.formatMessage({ id: "GENERAL.UPDATE"})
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

export default EditEventModal