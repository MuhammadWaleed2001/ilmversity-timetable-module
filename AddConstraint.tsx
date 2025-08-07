import CustomSelect from 'common/components/CustomSelect'
import {DatePicker} from 'common/components/Fields'
import {Form, Formik} from 'formik'
import {isEmpty} from 'lodash'
import React, {FC, useCallback, useEffect, useState} from 'react'
import {useIntl} from 'react-intl'
import {useDispatch} from 'react-redux'
import {toast} from 'react-toastify'
import {getClasses} from 'setup/redux/Actions/Class/class'
import {getTeacherList} from 'setup/redux/Actions/School/Teacher/teacher'
import {getSubjects} from 'setup/redux/Actions/Subject/subject'
import {addConstraint, getAllConstraints} from 'setup/redux/Actions/Timetable/timetable'
import * as yup from 'yup'

import {
  TIMETABLE_SUBCATEGORIES,
  TIME_VALIDATION_MESSAGES,
  convertMinutesToTime,
  validateTimeRange,
} from './components/utils'

// Day selector component
const DaySelector = ({
  selectedDays,
  onChange,
  duplicateDays = [],
}: {
  selectedDays: number[]
  onChange: (days: number[]) => void
  duplicateDays?: number[]
}) => {
  const days = [
    {label: 'M', value: 1, fullName: 'Monday'},
    {label: 'T', value: 2, fullName: 'Tuesday'},
    {label: 'W', value: 3, fullName: 'Wednesday'},
    {label: 'T', value: 4, fullName: 'Thursday'},
    {label: 'F', value: 5, fullName: 'Friday'},
    {label: 'S', value: 6, fullName: 'Saturday'},
    {label: 'S', value: 7, fullName: 'Sunday'},
  ]

  const toggleDay = (dayValue: number) => {
    const newDays = selectedDays.includes(dayValue)
      ? selectedDays.filter((d) => d !== dayValue)
      : [...selectedDays, dayValue]
    onChange(newDays)
  }

  return (
    <div className='d-flex gap-2 flex-wrap'>
      {days.map((day) => (
        <button
          key={day.value}
          type='button'
          className={`btn btn-sm ${
            selectedDays.includes(day.value) ? 'btn-primary' : 'btn-outline-primary bg-white'
          } rounded-circle d-flex align-items-center justify-content-center`}
          style={{
            width: '36px',
            height: '36px',
            border: selectedDays.includes(day.value) ? 'none' : '1px solid #009ef7',
            color: selectedDays.includes(day.value) ? '#ffffff' : '#009ef7',
            opacity: duplicateDays.includes(day.value) ? '0.5' : '1',
            position: 'relative',
          }}
          onClick={() => toggleDay(day.value)}
          title={day.fullName}
        >
          {day.label}
        </button>
      ))}
    </div>
  )
}

interface FormValues {
  categoryId?: any
  startTime?: string
  endTime?: string
  start_time?: string
  end_time?: string
  day?: number[] | number
  teacherId?: string
  subjectId?: string
  classId?: string
  value?: number
  type?: string
  [key: string]: any
}

type Props = {
  constraintType: any
  setShouldReloadForm: (flag: boolean) => void
  setDuplicateConstraints: (constraints: string[]) => void
  selectedLevelId: number | null
  selectedDurationId: number | null
}

/**
 * AddConstraint is a form component that dynamically renders fields based on the constraintType's allowed_values.
 * It fetches teachers, subjects, and classes from the backend and uses Formik to handle form submission.
 * It expects a constraintType prop with an id, categoryId, and allowed_values.
 * allowed_values is a JSON string containing the allowed values for each field.
 * The component renders a Formik form with the correct fields and handles form submission.
 * It also handles errors and displays a loading indicator when fetching data.
 * @param {object} constraintType - The constraint type object with id, categoryId, and allowed_values.
 * @param {function} setShouldReloadForm - A function to set whether the parent component should reload the form.
 * @param {function} setDuplicateConstraints - A function to set duplicate constraint IDs for animation.
 */
const AddConstraint: FC<Props> = ({
  constraintType,
  setShouldReloadForm,
  setDuplicateConstraints,
  selectedLevelId,
  selectedDurationId,
}) => {
  const [data, setData]: any = useState({
    teachers: null,
    subjects: null,
    classes: null,
    loading: false,
    value: null,
    startTime: null,
    endTime: null,
    selectedDays: [], // Added for multiple day selection
    type: null, // Added for Break Timings Per Day type selection
  })

  const {allowed_values} = constraintType
  const dispatch = useDispatch()
  const intl = useIntl()
  const [, setError] = useState('')
  const [validationFields, setValidationFields] = useState<any>({})
  const [, setIsConstraintUnique] = useState(false)
  const [timeError, setTimeError] = useState<string | null>(null)
  // Remove the duplicateConstraints state from here since we're now receiving the setter as a prop
  // const [duplicateConstraints, setDuplicateConstraints] = useState<string[]>([])

  const fetchData = useCallback(() => {
    setData((prevState: any) => ({...prevState, loading: true}))

    // Fetch teachers, subjects, and classes
    Promise.all([
      dispatch(
        getTeacherList(
          {},
          (res: any) =>
            setData((prevState: any) => ({
              ...prevState,
              teachers: res.result.data.map((teacher: any) => ({
                label: `${teacher.full_name} (${teacher.level})`,
                value: teacher.id,
              })),
            })),
          (err: any) => handleError(err)
        )
      ),

      dispatch(
        getSubjects(
          {},
          (res: any) =>
            setData((prevState: any) => ({
              ...prevState,
              subjects: res.result.data.map((subject: any) => ({
                label: `${subject.name} (${subject.class_name})`,
                value: subject.id,
              })),
            })),
          (err: any) => handleError(err)
        )
      ),

      dispatch(
        getClasses(
          {},
          (res: any) =>
            setData((prevState: any) => ({
              ...prevState,
              classes: res.result.data.map((item: any) => ({
                label: `${item.name} (${item.branch_name})`,
                value: item.id,
              })),
            })),
          (err: any) => handleError(err)
        )
      ),
    ]).finally(() => setData((prevState: any) => ({...prevState, loading: false})))
  }, [dispatch])

  useEffect(() => {
    fetchData()
  }, [fetchData])

  /**
   * Determines the validation types for parsed constraint values.
   *
   * This function analyzes the parsedValues object to map each key
   * to a specific validation type based on its characteristics.
   * It updates the isConstraintUnique state if any value is marked
   * as unique. It categorizes keys into validation types such as
   * 'time', 'day', 'teacher', 'subject', 'class', or 'number'.
   *
   * @param {object} parsedValues - The parsed values object with
   *                                keys representing field names
   *                                and values containing their
   *                                data types and uniqueness flag.
   * @returns {object} - An object mapping each key to its validation type.
   */

  const getValidationType = useCallback(
    (parsedValues: any) => {
      const validationFields: any = {}

      Object.keys(parsedValues).forEach((key) => {
        const value = parsedValues[key]
        if (value.isConstraintUnique) {
          setIsConstraintUnique(true)
        } else {
          setIsConstraintUnique(false)
        }
        if (
          key === 'startTime' ||
          key === 'endTime' ||
          key === 'start_time' ||
          key === 'end_time'
        ) {
          validationFields[key] = 'time'
        } else if (key.includes('day') && value.dataType === 'int') validationFields[key] = 'day'
        else if (key === 'teacherId' && value.dataType === 'int') validationFields[key] = 'teacher'
        else if (key === 'subjectId' && value.dataType === 'int') validationFields[key] = 'subject'
        else if (key === 'classId' && value.dataType === 'int') validationFields[key] = 'class'
        else if (key === 'type' && value.dataType === 'string') validationFields[key] = 'type'
        else if (value.dataType === 'int' || value.dataType === 'float' || value === 'minutes')
          validationFields[key] = 'number'
      })

      // Add type field specifically for Break Timings Per Day (ID: 22)
      if (constraintType.id === TIMETABLE_SUBCATEGORIES.BREAK_TIMINGS_PER_DAY) {
        validationFields['type'] = 'type'
      }

      return validationFields
    },
    [constraintType.id]
  )

  const generateValidationSchema = (validationFields: any) => {
    const schemaFields: any = {}

    Object.keys(validationFields).forEach((key) => {
      const fieldType = validationFields[key]

      switch (fieldType) {
        case 'time':
          schemaFields[key] = yup.string().required(`${key} is required`)
          break
        case 'day':
          schemaFields[key] = yup
            .array()
            .of(yup.number().min(1).max(7))
            .min(1, 'Please select at least one day')
            .required('Please select at least one day')
          break
        case 'teacher':
        case 'subject':
        case 'class':
          schemaFields[key] = yup.string().required(`${key} is required`)
          break
        case 'type':
          schemaFields[key] = yup
            .string()
            .required(`${key} is required`)
            .oneOf(['both', 'practical'], 'Please select either "both" or "practical"')
          break
        case 'number':
          // Custom validation for MAX_PERIODS_PER_DAY
          if (constraintType.id === TIMETABLE_SUBCATEGORIES.MAX_PERIODS_PER_DAY) {
            schemaFields[key] = yup
              .number()
              .required(`${key} is required`)
              .min(1, 'Value must be at least 1')
              .max(50, 'Value cannot be more than 50')
          } else {
            schemaFields[key] = yup
              .number()
              .required(`${key} is required`)
              .min(0, `${key} must be a positive number`)
          }
          break
        default:
          schemaFields[key] = yup.string().required(`${key} is required`)
      }
    }) // Add custom validation for time range
    if (schemaFields.startTime && schemaFields.endTime) {
      schemaFields.endTime = schemaFields.endTime.test(
        'is-after-start',
        TIME_VALIDATION_MESSAGES.END_TIME_BEFORE_START,
        function (this: yup.TestContext, endTime: string) {
          const startTime = this.parent.startTime
          if (startTime && endTime) {
            if (!validateTimeRange(startTime, endTime)) {
              return false
            }
          }
          return true
        }
      )
    }

    // Add validation specific to Break Timings
    if (
      constraintType.id === TIMETABLE_SUBCATEGORIES.BREAK_TIMINGS &&
      schemaFields.start_time &&
      schemaFields.end_time
    ) {
      schemaFields.end_time = schemaFields.end_time.test(
        'is-after-start',
        TIME_VALIDATION_MESSAGES.END_TIME_BEFORE_START,
        function (this: yup.TestContext, endTime: string) {
          const startTime = this.parent.start_time
          if (startTime && endTime) {
            if (!validateTimeRange(startTime, endTime)) {
              return false
            }
          }
          return true
        }
      )
    }

    return yup.object().shape(schemaFields)
  }

  useEffect(() => {
    if (!allowed_values) return

    try {
      const fixedJsonString = allowed_values.replace(/,(\s*})/g, '$1')
      const parsedValues = JSON.parse(fixedJsonString)
      const inferredValidationFields = getValidationType(parsedValues)
      setValidationFields(inferredValidationFields)
    } catch (error) {
      console.error('Error parsing allowed_values:', error)
    }
  }, [allowed_values, getValidationType, constraintType.id])

  const handleError = (err: any) => {
    setError(err?.response?.data?.message ?? 'Something went wrong')
  }

  const checkForDuplicates = (
    payload: any,
    onSuccess: () => void,
    onFailure: (error: any) => void
  ) => {
    dispatch(
      getAllConstraints(
        {
          categoryId: constraintType?.categoryId,
          subCategoryId: constraintType?.id,
          level_id: selectedLevelId,
          duration_id: selectedDurationId,
        },
        (res: any) => {
          const constraints = res.result || []
          let isDuplicate = false
          const duplicateIds: string[] = []

          // For course allocation constraints
          if (constraintType.id === TIMETABLE_SUBCATEGORIES.COURSE_ALLOCATION_TEACHER_SPECIFIC) {
            constraints.forEach((constraint: any) => {
              const existingData = constraint.data ? JSON.parse(constraint.data) : {}
              if (
                existingData.classId === payload.data.classId &&
                existingData.teacherId === payload.data.teacherId &&
                existingData.subjectId === payload.data.subjectId
              ) {
                isDuplicate = true
                duplicateIds.push(constraint.id)
              }
            })
          } else {
            // For other constraints
            constraints.forEach((constraint: any) => {
              const existingData = constraint.data ? JSON.parse(constraint.data) : {}
              const payloadData = payload.data

              // Compare all properties except day
              const isDataMatch = Object.keys(payloadData).every((key) => {
                if (key === 'day') return true // Skip day comparison
                return existingData[key] === payloadData[key]
              })

              // For constraints with days
              if (isDataMatch && existingData.day && payloadData.day) {
                // Check if there's any day overlap
                const existingDays = Array.isArray(existingData.day)
                  ? existingData.day
                  : [existingData.day]
                const newDays = Array.isArray(payloadData.day) ? payloadData.day : [payloadData.day]
                if (existingDays.some((day: any) => newDays.includes(day))) {
                  isDuplicate = true
                  duplicateIds.push(constraint.id)
                }
              }
            })
          }
          if (isDuplicate) {
            setDuplicateConstraints(duplicateIds)
            setShouldReloadForm(true) // Close the modal by triggering reload
            toast.error(intl.formatMessage({id: 'TIMETABLE.CONSTRAINT_DUPLICATE_ERROR'}))
          } else {
            dispatch(addConstraint(constraintType?.id, payload, onSuccess, onFailure))
          }
        },
        onFailure
      )
    )
  }
  const handleSubmit = (values: any, actions: any) => {
    // Add specific validation for Break Timings
    if (constraintType.id === TIMETABLE_SUBCATEGORIES.BREAK_TIMINGS) {
      const startTimeKey = values.startTime ? 'startTime' : 'start_time'
      const endTimeKey = values.endTime ? 'endTime' : 'end_time'

      if (values[startTimeKey] && values[endTimeKey]) {
        if (!validateTimeRange(values[startTimeKey], values[endTimeKey])) {
          setTimeError(TIME_VALIDATION_MESSAGES.END_TIME_BEFORE_START)
          actions.setSubmitting(false)
          return
        }
      }
    }
    // Add time validation check for other categories
    else if (values.startTime && values.endTime) {
      if (!validateTimeRange(values.startTime, values.endTime)) {
        setTimeError(TIME_VALIDATION_MESSAGES.END_TIME_BEFORE_START)
        actions.setSubmitting(false)
        return
      }
    }
    setTimeError(null) // Clear any existing time error

    const allowedValuesPayload: any = {}
    const parsedValues =
      constraintType.id !== TIMETABLE_SUBCATEGORIES.COURSE_ALLOCATION_TEACHER_SPECIFIC &&
      JSON.parse(allowed_values)

    if (constraintType.id !== TIMETABLE_SUBCATEGORIES.COURSE_ALLOCATION_TEACHER_SPECIFIC) {
      Object.keys(parsedValues).forEach((key) => {
        if (key === 'day') {
          // Handle multiple days for both off-day and school timings constraints
          allowedValuesPayload[key] = data.selectedDays.length > 0 ? data.selectedDays : values[key]
        } else if (data[key]) {
          allowedValuesPayload[key] = data[key]
        } else if (values[key]) {
          allowedValuesPayload[key] = values[key]
        }
      })

      // Add type field for Break Timings Per Day (ID: 22)
      if (constraintType.id === TIMETABLE_SUBCATEGORIES.BREAK_TIMINGS_PER_DAY && data.type) {
        allowedValuesPayload.type = data.type
      }

      // Check if multiple days are selected
      if (data.selectedDays.length > 0) {
        // We'll check each day's constraint individually
        let hasError = false

        // Function to handle a single day's constraint
        const handleSingleDay = (day: number) => {
          return new Promise<void>((resolve, reject) => {
            const dayPayload = {
              subCategoryId: constraintType?.id,
              categoryId: constraintType?.categoryId,
              level_id: selectedLevelId,
              duration_id: selectedDurationId,
              data: {
                ...allowedValuesPayload,
                day: day,
              },
            }

            checkForDuplicates(
              dayPayload,
              () => resolve(),
              (error) => reject(error)
            )
          })
        }

        // Process each day sequentially to avoid race conditions
        const processAllDays = async () => {
          for (const day of data.selectedDays) {
            try {
              await handleSingleDay(day)
            } catch (error) {
              hasError = true
              handleError(error)
              break
            }
          }

          actions.setSubmitting(false)
          if (!hasError) {
            toast.success(intl.formatMessage({id: 'TIMETABLE.ADD_CONSTRAINT_SUCCESS'}))
            setShouldReloadForm(true)
          }
        }

        processAllDays()
      } else {
        // Handle single day constraint
        const payload = {
          subCategoryId: constraintType?.id,
          categoryId: constraintType?.categoryId,
          level_id: selectedLevelId,
          duration_id: selectedDurationId,
          data: allowedValuesPayload,
        }

        checkForDuplicates(
          payload,
          () => {
            actions.setSubmitting(false)
            toast.success(intl.formatMessage({id: 'TIMETABLE.ADD_CONSTRAINT_SUCCESS'}))
            setShouldReloadForm(true)
          },
          (error) => {
            handleError(error)
            actions.setSubmitting(false)
          }
        )
      }
    } else {
      const valueP = {
        classId: values?.classId,
        teacherId: values?.teacherId,
        subjectId: values?.subjectId,
      }
      const payload = {
        subCategoryId: constraintType?.id,
        categoryId: constraintType?.categoryId,
        data: valueP,
      }

      checkForDuplicates(
        payload,
        () => {
          actions.setSubmitting(false)
          toast.success(intl.formatMessage({id: 'TIMETABLE.ADD_CONSTRAINT_SUCCESS'}))
          setShouldReloadForm(true)
        },
        (error) => {
          handleError(error)
          actions.setSubmitting(false)
        }
      )
    }
  }

  if (data.loading) {
    return (
      <span
        className='indicator-progress'
        style={{display: 'block', margin: 'auto', padding: '10px', alignItems: 'center'}}
      >
        Please wait... <span className='spinner-border spinner-border-sm align-middle ms-2'></span>
      </span>
    )
  }

  return (
    <Formik<FormValues>
      initialValues={{
        categoryId: constraintType?.categoryId,
        ...Object.keys(validationFields).reduce((acc: {[key: string]: any}, key) => {
          acc[key] = ''
          return acc
        }, {}),
      }}
      onSubmit={handleSubmit}
      validationSchema={generateValidationSchema(validationFields)} // Dynamic validation
      validateOnChange={true}
      validateOnBlur={true}
    >
      {({errors, setFieldTouched, setFieldValue, submitCount, isSubmitting}) => (
        <Form>
          {' '}
          {submitCount > 0 &&
            !isEmpty(errors) &&
            !(
              Object.keys(errors).length === 1 &&
              (errors as any).endTime === 'End time must be after start time'
            ) && (
              <div className='notice d-flex bg-light-danger rounded border-danger border border-dashed mb-9 p-6 m-4'>
                <i className='ki-duotone ki-information fs-2tx text-danger me-4'>
                  <span className='path1'></span>
                  <span className='path2'></span>
                  <span className='path3'></span>
                </i>
                <div className='d-flex flex-stack flex-grow-1 '>
                  <div className=' fw-semibold'>
                    <h4 className='text-gray-900 fw-bold'>
                      {intl.formatMessage({id: 'SCHEDULE.TIMETABLE.FORM_ERROR_TITLE'})}
                    </h4>
                    <div className='fs-6 text-gray-700 '>
                      {intl.formatMessage({id: 'SCHEDULE.TIMETABLE.FORM_ERROR_MSG'})}
                    </div>
                  </div>
                </div>
              </div>
            )}
          <div className='card card-xl-stretch mb-xl-8 min-h-125px'>
            <div className='card-body column d-flex flex-column'>
              {/* Dynamically Render Fields */}
              {Object.keys(validationFields).map((fieldKey) => {
                const fieldType = validationFields[fieldKey]

                switch (fieldType) {
                  case 'time':
                    return (
                      <div className='mb-3' key={fieldKey}>
                        <label className='form-label'>{fieldKey.replace(/([A-Z])/g, ' $1')}</label>
                        <DatePicker
                          required
                          name={fieldKey}
                          groupClass='me-1'
                          options={{dateFormat: 'H:i', noCalendar: true, enableTime: true}}
                          onChange={(date) => {
                            const formattedTime = new Date(date[0]).toLocaleTimeString([], {
                              hour: '2-digit',
                              minute: '2-digit',
                              hour12: false,
                            })
                            setFieldValue(fieldKey, formattedTime)
                            setFieldTouched(fieldKey, true, false)
                            setData((prevState: any) => ({
                              ...prevState,
                              [fieldKey]: formattedTime,
                            }))

                            // Add validation when either time changes
                            if (
                              (fieldKey === 'startTime' || fieldKey === 'start_time') &&
                              (data.endTime || data.end_time)
                            ) {
                              const endTimeValue = data.endTime || data.end_time
                              if (!validateTimeRange(formattedTime, endTimeValue)) {
                                setTimeError(TIME_VALIDATION_MESSAGES.END_TIME_BEFORE_START)
                              } else {
                                setTimeError(null)
                              }
                            } else if (
                              (fieldKey === 'endTime' || fieldKey === 'end_time') &&
                              (data.startTime || data.start_time)
                            ) {
                              const startTimeValue = data.startTime || data.start_time
                              if (!validateTimeRange(startTimeValue, formattedTime)) {
                                setTimeError(TIME_VALIDATION_MESSAGES.END_TIME_BEFORE_START)
                              } else {
                                setTimeError(null)
                              }
                            }
                          }}
                          isClearable
                        />
                        {(fieldKey === 'endTime' || fieldKey === 'end_time') && timeError && (
                          <div className='text-danger fs-6 mt-1'>{timeError}</div>
                        )}
                      </div>
                    )
                  case 'day':
                    return (
                      <div className='mb-10' key={fieldKey}>
                        <label className='form-label'>Select Days</label>
                        <DaySelector
                          selectedDays={data.selectedDays}
                          onChange={(days) => {
                            setFieldTouched(fieldKey, true, false)
                            setError('')
                            setData((prevState: any) => ({...prevState, selectedDays: days}))
                            setFieldValue(fieldKey, days)
                          }}
                        />{' '}
                        {(errors as any)[fieldKey] &&
                          (typeof (errors as any)[fieldKey] === 'string' ? (
                            <div className='text-danger mt-2'>{(errors as any)[fieldKey]}</div>
                          ) : Array.isArray((errors as any)[fieldKey]) ? (
                            ((errors as any)[fieldKey] as string[]).map((err, idx) => (
                              <div className='text-danger mt-2' key={idx}>
                                {err}
                              </div>
                            ))
                          ) : null)}
                      </div>
                    )
                  case 'teacher':
                    return (
                      <React.Fragment key={fieldKey}>
                        <div className='mb-10'>
                          <CustomSelect
                            required
                            name='teacherId'
                            label='Teacher'
                            options={data.teachers}
                            onChange={(e: any) => {
                              setFieldTouched(fieldKey, true, false) // Ensure
                              setData((prevState: any) => ({
                                ...prevState,
                                [fieldKey]: e.value,
                              }))
                            }}
                          />
                        </div>
                      </React.Fragment>
                    )
                  case 'subject':
                    return (
                      <React.Fragment key={fieldKey}>
                        <div className='mb-10'>
                          <CustomSelect
                            required
                            name='subjectId'
                            label='Subjects'
                            options={data.subjects}
                            onChange={(e: any) => {
                              setFieldTouched(fieldKey, true, false) // Ensure
                              setData((prevState: any) => ({
                                ...prevState,
                                [fieldKey]: e.value,
                              }))
                            }}
                          />
                        </div>
                      </React.Fragment>
                    )
                  case 'class':
                    return (
                      <React.Fragment key={fieldKey}>
                        <div className='mb-10'>
                          <CustomSelect
                            required
                            name='classId'
                            label='Class'
                            options={data.classes}
                            onChange={(e: any) => {
                              setFieldTouched(fieldKey, true, false) // Ensure
                              setData((prevState: any) => ({
                                ...prevState,
                                [fieldKey]: e.value,
                              }))
                            }}
                          />
                        </div>
                      </React.Fragment>
                    )
                  case 'type':
                    return (
                      <React.Fragment key={fieldKey}>
                        <div className='mb-10'>
                          <CustomSelect
                            required
                            name='type'
                            label='Type'
                            options={[
                              {label: 'Both', value: 'both'},
                              {label: 'Practical', value: 'practical'},
                            ]}
                            onChange={(e: any) => {
                              setFieldTouched(fieldKey, true, false)
                              setData((prevState: any) => ({
                                ...prevState,
                                type: e.value,
                              }))
                              setFieldValue(fieldKey, e.value)
                            }}
                          />
                        </div>
                      </React.Fragment>
                    )
                  case 'teacherSubject':
                    return (
                      <React.Fragment key={fieldKey}>
                        <div className='mb-10'>
                          <CustomSelect
                            required
                            name='teacherId'
                            label='Teacher'
                            options={data.teachers}
                          />
                        </div>
                        <div className='mb-10'>
                          <CustomSelect name='subjectId' label='Subjects' options={data.subjects} />
                        </div>
                      </React.Fragment>
                    )

                  case 'classTimings':
                    return (
                      <React.Fragment key={fieldKey}>
                        <div className='mb-10'>
                          <CustomSelect
                            required
                            name='selectedClass'
                            label='Class'
                            options={data.classes}
                          />
                        </div>
                        <div className='mb-3'>
                          <label className='form-label'>Start Time</label>
                          <DatePicker
                            required
                            name='startTime'
                            groupClass='me-1'
                            options={{dateFormat: 'H:i', noCalendar: true, enableTime: true}}
                            onChange={(date) =>
                              setData((prevState: any) => ({
                                ...prevState,
                                startTime: new Date(date[0]).toLocaleTimeString([], {
                                  hour: '2-digit',
                                  minute: '2-digit',
                                  hour12: false,
                                }),
                              }))
                            }
                            isClearable
                          />
                        </div>
                        <div className='mb-3'>
                          <label className='form-label'>End Time</label>
                          <DatePicker
                            required
                            name='endTime'
                            groupClass='me-1'
                            options={{dateFormat: 'H:i', noCalendar: true, enableTime: true}}
                            onChange={(date) =>
                              setData((prevState: any) => ({
                                ...prevState,
                                endTime: new Date(date[0]).toLocaleTimeString([], {
                                  hour: '2-digit',
                                  minute: '2-digit',
                                  hour12: false,
                                }),
                              }))
                            }
                            isClearable
                          />
                        </div>
                      </React.Fragment>
                    )
                  case 'number':
                    return (
                      <div className='mb-10' key={fieldKey}>
                        {constraintType.id ===
                          TIMETABLE_SUBCATEGORIES.MAX_LESSONS_PER_TEACHER_PER_DAY ||
                        constraintType.id ===
                          TIMETABLE_SUBCATEGORIES.MAX_HOURS_PER_MINUTES_PER_TEACHER_PER_DAY ||
                        constraintType.id === TIMETABLE_SUBCATEGORIES.MAX_PERIODS_PER_DAY ? (
                          <>
                            <label className='form-label'>
                              {constraintType.id ===
                              TIMETABLE_SUBCATEGORIES.MAX_LESSONS_PER_TEACHER_PER_DAY
                                ? 'Enter Value of Max Lessons'
                                : constraintType.id === TIMETABLE_SUBCATEGORIES.MAX_PERIODS_PER_DAY
                                  ? 'Enter Value of Max Periods Per Day'
                                  : 'Enter Value of Free Periods'}
                            </label>
                            <input
                              type='number'
                              className='form-control'
                              name={fieldKey}
                              required
                              min='1'
                              max='50'
                              onChange={(e) => {
                                let value = parseInt(e.target.value)
                                if (isNaN(value)) value = 0
                                setData((prevState: any) => ({
                                  ...prevState,
                                  value: value,
                                }))
                                setFieldValue(fieldKey, value)
                              }}
                              value={data.value || ''}
                            />{' '}
                            {constraintType.id === TIMETABLE_SUBCATEGORIES.MAX_PERIODS_PER_DAY &&
                              (errors as any)[fieldKey] &&
                              (typeof (errors as any)[fieldKey] === 'string' ? (
                                <div className='text-danger mt-2'>{(errors as any)[fieldKey]}</div>
                              ) : null)}
                          </>
                        ) : (
                          <>
                            <label className='form-label'>
                              {fieldKey.replace(/([A-Z])/g, ' $1')}
                            </label>
                            <DatePicker
                              required
                              name={fieldKey}
                              groupClass='me-1'
                              options={{
                                dateFormat: 'H:i',
                                noCalendar: true,
                                enableTime: true,
                              }}
                              onChange={(date) => {
                                const selectedTime = new Date(date[0])
                                const hours = selectedTime.getHours()
                                const minutes = selectedTime.getMinutes()
                                const totalMinutes = hours * 60 + minutes
                                setData((prevState: any) => ({
                                  ...prevState,
                                  value: totalMinutes,
                                }))
                                setFieldValue(fieldKey, totalMinutes)
                              }}
                              value={data.value ? convertMinutesToTime(data.value) : ''}
                              isClearable
                            />
                          </>
                        )}
                      </div>
                    )
                  default:
                    return null
                }
              })}

              <button
                type='submit'
                className='btn btn-primary btn-sm'
                data-kt-menu-dismiss='true'
                disabled={!!timeError || isSubmitting}
              >
                {intl.formatMessage({id: 'GENERAL.SAVE'})}
              </button>
            </div>
          </div>
        </Form>
      )}
    </Formik>
  )
}

export default AddConstraint
