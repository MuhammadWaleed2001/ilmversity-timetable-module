import {Form, Formik} from 'formik'
import moment from 'moment'
import React from 'react'
import {Button, Modal} from 'react-bootstrap'
import {useIntl} from 'react-intl'
import * as Yup from 'yup'

interface Props {
  show: boolean
  onClose: () => void
  onConfirm: (startDate: string, endDate: string) => void
  selectedBranch?: {name: string} | null
  selectedLevel?: {name: string} | null
  selectedDuration?: {period: string; start_date: string; end_date: string} | null
  version?: {version_number: number} | null
}

// Input: DD-MM-YYYY format
// Output: YYYY-MM-DD format
const formatDateToYYYYMMDD = (dateStr: string): string => {
  if (!dateStr) return ''

  // If already in YYYY-MM-DD format, return as is
  if (/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return dateStr

  // Parse DD-MM-YYYY format using moment
  const momentDate = moment(dateStr, 'DD-MM-YYYY', true)
  if (momentDate.isValid()) {
    return momentDate.format('YYYY-MM-DD')
  }

  return ''
}

// Input: YYYY-MM-DD
// Output: DD-MM-YYYY
const formatDateToDDMMYYYY = (dateStr: string): string => {
  if (!dateStr) return ''

  // Parse YYYY-MM-DD format using moment
  const momentDate = moment(dateStr, 'YYYY-MM-DD', true)
  if (momentDate.isValid()) {
    return momentDate.format('DD-MM-YYYY')
  }

  return ''
}

const ActivateTimetableModal: React.FC<Props> = ({
  show,
  onClose,
  onConfirm,
  selectedBranch,
  selectedLevel,
  selectedDuration,
  version,
}) => {
  const intl = useIntl()

  // Helper function to get tomorrow's date using moment
  const getTomorrowDate = () => moment().add(1, 'day')
  const getTomorrowFormatted = () => getTomorrowDate().format('YYYY-MM-DD')

  // Create validation schema with proper date validations using moment
  const validationSchema = Yup.object().shape({
    startDate: Yup.string()
      .required(intl.formatMessage({id: 'SCHEDULE.TIMETABLE.AI.START_DATE'}) + ' is required')
      .test(
        'is-tomorrow-or-later',
        intl.formatMessage({id: 'SCHEDULE.TIMETABLE.AI.START_DATE'}) + ' must be tomorrow or later',
        function (value) {
          if (!value) return false
          const selectedDate = moment(value, 'YYYY-MM-DD')
          const tomorrow = getTomorrowDate().startOf('day')
          return selectedDate.isSameOrAfter(tomorrow)
        }
      ),
    endDate: Yup.string()
      .required(intl.formatMessage({id: 'SCHEDULE.TIMETABLE.AI.END_DATE'}) + ' is required')
      .test(
        'is-after-start',
        intl.formatMessage({id: 'SCHEDULE.TIMETABLE.AI.END_DATE'}) +
          ' must be after or equal to start date',
        function (value) {
          const {startDate} = this.parent
          if (!value || !startDate) return false
          const endMoment = moment(value, 'YYYY-MM-DD')
          const startMoment = moment(startDate, 'YYYY-MM-DD')
          return endMoment.isSameOrAfter(startMoment)
        }
      )
      .test(
        'is-before-duration-end',
        `${intl.formatMessage({id: 'SCHEDULE.TIMETABLE.AI.END_DATE'})} must not be after ${selectedDuration?.end_date || ''}`,
        function (value) {
          if (!value || !selectedDuration?.end_date) return true
          const endMoment = moment(value, 'YYYY-MM-DD')
          const durationEndMoment = moment(selectedDuration.end_date, 'DD-MM-YYYY')
          return endMoment.isSameOrBefore(durationEndMoment)
        }
      ),
  })

  const getDefaultStartDate = () => {
    const tomorrow = getTomorrowFormatted()

    if (selectedDuration?.start_date) {
      const formattedStartDate = formatDateToYYYYMMDD(selectedDuration.start_date)
      const selectedMoment = moment(formattedStartDate, 'YYYY-MM-DD')
      const tomorrowMoment = getTomorrowDate().startOf('day')

      // If selected duration start date is tomorrow or later, use it
      // Otherwise, use tomorrow as default
      return selectedMoment.isSameOrAfter(tomorrowMoment) ? formattedStartDate : tomorrow
    }

    return tomorrow
  }

  const initialValues = {
    startDate: getDefaultStartDate(),
    endDate: selectedDuration?.end_date ? formatDateToYYYYMMDD(selectedDuration.end_date) : '',
  }

  return (
    <Modal show={show} onHide={onClose} size='lg' backdrop='static'>
      <Modal.Header closeButton>
        <Modal.Title>
          <i className='fas fa-check-circle text-success me-2'></i>
          {intl.formatMessage({id: 'SCHEDULE.TIMETABLE.AI.ACTIVATE_TITLE'})}
        </Modal.Title>
      </Modal.Header>

      <Formik
        initialValues={initialValues}
        validationSchema={validationSchema}
        onSubmit={(values) => {
          // Convert YYYY-MM-DD back to DD-MM-YYYY format before sending
          const startDateDDMMYYYY = formatDateToDDMMYYYY(values.startDate)
          const endDateDDMMYYYY = formatDateToDDMMYYYY(values.endDate)
          onConfirm(startDateDDMMYYYY, endDateDDMMYYYY)
        }}
        enableReinitialize
      >
        {({values, errors, touched, handleChange, handleBlur, isValid}) => (
          <Form>
            <Modal.Body>
              <div className='mb-4'>
                <p className='mb-3'>
                  <strong>
                    {intl.formatMessage({id: 'SCHEDULE.TIMETABLE.AI.ACTIVATE_CONFIRMATION'})}
                  </strong>
                </p>

                <div className='card bg-light'>
                  <div className='card-body p-3'>
                    <h6 className='card-title mb-3'>
                      <i className='fas fa-info-circle text-primary me-2'></i>
                      {intl.formatMessage({id: 'SCHEDULE.TIMETABLE.AI.TIMETABLE_DETAILS'})}
                    </h6>
                    <div className='row'>
                      <div className='col-6'>
                        <p className='mb-2'>
                          <strong>
                            {intl.formatMessage({id: 'SCHEDULE.TIMETABLE.AI.BRANCH'})}:
                          </strong>
                          <br />
                          <span className='text-muted'>
                            {selectedBranch?.name || intl.formatMessage({id: 'COMMON.N_A'})}
                          </span>
                        </p>
                        <p className='mb-2'>
                          <strong>
                            {intl.formatMessage({id: 'SCHEDULE.TIMETABLE.AI.LEVEL'})}:
                          </strong>
                          <br />
                          <span className='text-muted'>
                            {selectedLevel?.name || intl.formatMessage({id: 'COMMON.N_A'})}
                          </span>
                        </p>
                      </div>
                      <div className='col-6'>
                        <p className='mb-2'>
                          <strong>
                            {intl.formatMessage({id: 'SCHEDULE.TIMETABLE.AI.DURATION'})}:
                          </strong>
                          <br />
                          <span className='text-muted'>
                            {selectedDuration?.period || intl.formatMessage({id: 'COMMON.N_A'})}
                          </span>
                        </p>
                        <p className='mb-2'>
                          <strong>
                            {intl.formatMessage({id: 'SCHEDULE.TIMETABLE.AI.VERSION'})}:
                          </strong>
                          <br />
                          <span className='text-muted'>V{version?.version_number}</span>
                        </p>
                      </div>
                    </div>
                    <p className='mb-0'>
                      <strong>{intl.formatMessage({id: 'SCHEDULE.TIMETABLE.AI.DURATION'})}:</strong>
                      <br />
                      <span className='text-muted'>
                        {selectedDuration?.start_date} to {selectedDuration?.end_date}
                      </span>
                    </p>
                  </div>
                </div>
              </div>

              <div className='row'>
                <div className='col-md-6'>
                  <div className='form-group mb-3'>
                    <label htmlFor='startDate' className='form-label fw-bold'>
                      {intl.formatMessage({id: 'SCHEDULE.TIMETABLE.AI.START_DATE'})}{' '}
                      <span className='text-danger'>*</span>
                    </label>
                    <input
                      type='date'
                      id='startDate'
                      name='startDate'
                      className={`form-control ${
                        touched.startDate && errors.startDate ? 'is-invalid' : ''
                      }`}
                      value={values.startDate}
                      onChange={handleChange}
                      onBlur={handleBlur}
                      min={getTomorrowFormatted()}
                      max={formatDateToYYYYMMDD(selectedDuration?.end_date || '')}
                    />
                    {touched.startDate && errors.startDate && (
                      <div className='invalid-feedback'>{errors.startDate}</div>
                    )}
                  </div>
                </div>

                <div className='col-md-6'>
                  <div className='form-group mb-3'>
                    <label htmlFor='endDate' className='form-label fw-bold'>
                      {intl.formatMessage({id: 'SCHEDULE.TIMETABLE.AI.END_DATE'})}{' '}
                      <span className='text-danger'>*</span>
                    </label>
                    <input
                      type='date'
                      id='endDate'
                      name='endDate'
                      className={`form-control ${
                        touched.endDate && errors.endDate ? 'is-invalid' : ''
                      }`}
                      value={values.endDate}
                      onChange={handleChange}
                      onBlur={handleBlur}
                      min={values.startDate || moment().format('YYYY-MM-DD')}
                      max={formatDateToYYYYMMDD(selectedDuration?.end_date || '')}
                    />
                    {touched.endDate && errors.endDate && (
                      <div className='invalid-feedback'>{errors.endDate}</div>
                    )}
                  </div>
                </div>
              </div>

              <div className='alert alert-warning'>
                <i className='fas fa-exclamation-triangle me-2'></i>
                <strong>Important:</strong>{' '}
                {intl.formatMessage({id: 'SCHEDULE.TIMETABLE.AI.ACTIVATE_WARNING'})}
              </div>
            </Modal.Body>

            <Modal.Footer>
              <Button variant='secondary' onClick={onClose}>
                <i className='fas fa-times me-2'></i>
                {intl.formatMessage({id: 'SCHEDULE.TIMETABLE.AI.CANCEL'})}
              </Button>
              <Button variant='success' type='submit' disabled={!isValid}>
                <i className='fas fa-check me-2'></i>
                {intl.formatMessage({id: 'SCHEDULE.TIMETABLE.AI.YES_ACTIVATE'})}
              </Button>
            </Modal.Footer>
          </Form>
        )}
      </Formik>
    </Modal>
  )
}

export default ActivateTimetableModal
