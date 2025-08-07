import Spinner from 'common/components/Spinner'
import React from 'react'
import {Button, Modal} from 'react-bootstrap'
import {useIntl} from 'react-intl'

interface TeacherMap {
  [key: number]: string
}

interface OverbookedTeacher {
  teacherId: number
  totalLectureTime: number
  availableMinutes: number
}

interface OverbookedTeachersModalProps {
  show: boolean
  onHide: () => void
  overbookedTeachers: OverbookedTeacher[]
  teacherNames: TeacherMap
  onProceed: (model: number) => void
  loading?: boolean
}

const OverbookedTeachersModal: React.FC<OverbookedTeachersModalProps> = ({
  show,
  onHide,
  overbookedTeachers,
  teacherNames,
  onProceed,
  loading = false,
}) => {
  const [selectedModel, setSelectedModel] = React.useState('1')
  const intl = useIntl()

  return (
    <Modal centered show={show} onHide={onHide} backdrop='static' size='lg'>
      <Modal.Header closeButton>
        <Modal.Title>
          {intl.formatMessage({id: 'SCHEDULE.TIMETABLE.OVERBOOKED_TEACHERS_MODAL_TITLE'})}
        </Modal.Title>
      </Modal.Header>
      <Modal.Body className='py-2'>
        {loading ? (
          <div
            className='d-flex justify-content-center align-items-center'
            style={{minHeight: 200}}
          >
            <Spinner color='primary' />
          </div>
        ) : (
          <>
            {' '}
            {overbookedTeachers.length > 0 ? (
              <>
                <div className='alert alert-warning py-2 mb-3'>
                  <div className='d-flex align-items-center'>
                    {' '}
                    <i className='fa fa-exclamation-triangle fa-2x text-warning me-2'></i>
                    <div>
                      <h4 className='mb-1'>
                        {intl.formatMessage({
                          id: 'SCHEDULE.TIMETABLE.OVERBOOKED_TEACHERS_MODAL_SUBTITLE',
                        })}
                      </h4>
                      <p className='mb-0'>
                        {intl.formatMessage({
                          id: 'SCHEDULE.TIMETABLE.OVERBOOKED_TEACHERS_MODAL_DESCRIPTION',
                        })}
                      </p>
                    </div>
                  </div>
                </div>

                <div className='table-responsive'>
                  <table className='table table-sm table-bordered'>
                    <thead className='thead-light'>
                      <tr>
                        <th className='text-center'>
                          <strong>
                            {intl.formatMessage({
                              id: 'SCHEDULE.TIMETABLE.OVERBOOKED_TEACHERS_MODAL_TEACHER_NAME',
                            })}
                          </strong>
                        </th>
                        <th className='text-center'>
                          <strong>
                            {intl.formatMessage({
                              id: 'SCHEDULE.TIMETABLE.OVERBOOKED_TEACHERS_MODAL_REQUIRED_TIME',
                            })}
                          </strong>
                        </th>
                        <th className='text-center'>
                          <strong>
                            {intl.formatMessage({
                              id: 'SCHEDULE.TIMETABLE.OVERBOOKED_TEACHERS_MODAL_AVAILABLE_TIME',
                            })}
                          </strong>
                        </th>
                        <th className='text-center'>
                          <strong>
                            {intl.formatMessage({
                              id: 'SCHEDULE.TIMETABLE.OVERBOOKED_TEACHERS_MODAL_STATUS',
                            })}
                          </strong>
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {overbookedTeachers.map((teacher, index) => {
                        const requiredHours = Math.floor(teacher.totalLectureTime / 60)
                        const requiredMinutes = teacher.totalLectureTime % 60
                        const availableHours = Math.floor(teacher.availableMinutes / 60)
                        const availableMinutes = teacher.availableMinutes % 60

                        return (
                          <tr key={index}>
                            <td>
                              {teacherNames[teacher.teacherId] ||
                                `Teacher ID: ${teacher.teacherId}`}
                            </td>
                            <td className='text-center'>
                              {requiredHours}h {requiredMinutes}m
                            </td>
                            <td className='text-center'>
                              {availableHours}h {availableMinutes}m
                            </td>
                            <td className='text-center'>
                              <span className='badge badge-danger'>
                                {intl.formatMessage({
                                  id: 'SCHEDULE.TIMETABLE.OVERBOOKED_BADGE',
                                })}
                              </span>
                            </td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>
                {/* Disclaimer Section */}
                <div className='mt-4 p-3 border border-danger rounded bg-danger bg-opacity-10'>
                  <h5 className='text-danger fw-bold'>
                    {intl.formatMessage({id: 'SCHEDULE.TIMETABLE.OVERBOOKED_DISCLAIMER_TITLE'})}
                  </h5>
                  <p className='text-danger mb-0'>
                    <strong>
                      {intl.formatMessage({
                        id: 'SCHEDULE.TIMETABLE.OVERBOOKED_DISCLAIMER_WARNING_TITLE',
                      })}
                    </strong>{' '}
                    {intl.formatMessage({id: 'SCHEDULE.TIMETABLE.OVERBOOKED_DISCLAIMER_DESC'})}
                  </p>
                </div>
                {/* Show message below disclaimer if Model 1 is selected */}
                {selectedModel === '1' && (
                  <div style={{fontSize: '1.2rem'}} className='mt-3 alert alert-info'>
                    <strong>Note:</strong> For Generating Timetable from Model 1, you first have to
                    resolve overbooked conflicts.
                  </div>
                )}
              </>
            ) : (
              <div className='alert alert-success py-2 mb-3'>
                <div className='d-flex align-items-center'>
                  {' '}
                  <i className='fa fa-check-circle fa-2x text-success me-2'></i>
                  <div>
                    <h4 className='mb-1'>
                      {intl.formatMessage({
                        id: 'SCHEDULE.TIMETABLE.OVERBOOKED_NO_SCHEDULING_CONFLICT_TITLE',
                      })}
                    </h4>
                    <p className='mb-0'>
                      {intl.formatMessage({
                        id: 'SCHEDULE.TIMETABLE.OVERBOOKED_NO_SCHEDULING_CONFLICT_DESCRIPTION',
                      })}
                    </p>
                  </div>
                </div>
              </div>
            )}
          </>
        )}
      </Modal.Body>
      <Modal.Footer className='py-2 d-flex justify-content-between'>
        <div className='d-flex align-items-center gap-2'>
          <span className='fw-bold mb-0' style={{whiteSpace: 'nowrap', fontWeight: 'bold'}}>
            {intl.formatMessage({
              id: 'SCHEDULE.TIMETABLE.OVERBOOKED_SELECT_MODEL_TEXT',
            })}
          </span>
          <select
            className='form-select'
            value={selectedModel}
            onChange={(e) => setSelectedModel(e.target.value)}
            disabled={loading}
            style={{width: 'auto', minWidth: 120}}
          >
            <option value='1'>
              {intl.formatMessage({id: 'SCHEDULE.TIMETABLE.OVERBOOKED_SELECT_MODEL_OPTION_1'})}
            </option>
            <option value='2'>
              {intl.formatMessage({id: 'SCHEDULE.TIMETABLE.OVERBOOKED_SELECT_MODEL_OPTION_2'})}
            </option>
            <option value='3'>
              {intl.formatMessage({id: 'SCHEDULE.TIMETABLE.OVERBOOKED_SELECT_MODEL_OPTION_3'})}
            </option>
          </select>
        </div>
        <div className='d-flex gap-2'>
          <Button variant='secondary' onClick={onHide} disabled={loading}>
            {intl.formatMessage({
              id: 'GENERAL.CANCEL',
            })}
          </Button>{' '}
          {/* Show Generate Anyway button if either there are no conflicts OR model is not 1 */}
          {(overbookedTeachers.length === 0 || selectedModel !== '1') && (
            <Button
              variant='danger'
              onClick={() => {
                onHide()
                onProceed(parseInt(selectedModel))
              }}
              disabled={loading}
            >
              {' '}
              <span
                className='svg-icon svg-icon-white svg-icon-2x me-2'
                style={{verticalAlign: 'middle'}}
              >
                {/* begin::Svg Icon | path:/media/svg/icons/Navigation/Sign-in.svg */}
                <svg
                  xmlns='http://www.w3.org/2000/svg'
                  width='24px'
                  height='24px'
                  viewBox='0 0 24 24'
                  version='1.1'
                >
                  <g stroke='none' strokeWidth='1' fill='none' fillRule='evenodd'>
                    <rect x='0' y='0' width='24' height='24' />{' '}
                    <rect
                      fill='#ffffff'
                      opacity='0.3'
                      transform='translate(9.000000, 12.000000) rotate(-270.000000) translate(-9.000000, -12.000000) '
                      x='8'
                      y='6'
                      width='2'
                      height='12'
                      rx='1'
                    />
                    <path
                      d='M20,7.00607258 C19.4477153,7.00607258 19,6.55855153 19,6.00650634 C19,5.45446114 19.4477153,5.00694009 20,5.00694009 L21,5.00694009 C23.209139,5.00694009 25,6.7970243 25,9.00520507 L25,15.001735 C25,17.2099158 23.209139,19 21,19 L9,19 C6.790861,19 5,17.2099158 5,15.001735 L5,8.99826498 C5,6.7900842 6.790861,5 9,5 L10.0000048,5 C10.5522896,5 11.0000048,5.44752105 11.0000048,5.99956624 C11.0000048,6.55161144 10.5522896,6.99913249 10.0000048,6.99913249 L9,6.99913249 C7.8954305,6.99913249 7,7.89417459 7,8.99826498 L7,15.001735 C7,16.1058254 7.8954305,17.0008675 9,17.0008675 L21,17.0008675 C22.1045695,17.0008675 23,16.1058254 23,15.001735 L23,9.00520507 C23,7.90111468 22.1045695,7.00607258 21,7.00607258 L20,7.00607258 Z'
                      fill='#ffffff'
                      fillRule='nonzero'
                      opacity='0.3'
                      transform='translate(15.000000, 12.000000) rotate(-90.000000) translate(-15.000000, -12.000000) '
                    />
                    <path
                      d='M16.7928932,9.79289322 C17.1834175,9.40236893 17.8165825,9.40236893 18.2071068,9.79289322 C18.5976311,10.1834175 18.5976311,10.8165825 18.2071068,11.2071068 L15.2071068,14.2071068 C14.8165825,14.5976311 14.1834175,14.5976311 13.7928932,14.2071068 L10.7928932,11.2071068 C10.4023689,10.8165825 10.4023689,10.1834175 10.7928932,9.79289322 C11.1834175,9.40236893 11.8165825,9.40236893 12.2071068,9.79289322 L14.5,12.0857864 L16.7928932,9.79289322 Z'
                      fill='#ffffff'
                      fillRule='nonzero'
                      transform='translate(14.500000, 12.000000) rotate(-90.000000) translate(-14.500000, -12.000000) '
                    />
                  </g>
                </svg>
                {/* end::Svg Icon */}
              </span>
              {overbookedTeachers.length === 0
                ? intl.formatMessage({
                    id: 'SCHEDULE.TIMETABLE.OVERBOOKED_GENERATE_TIMETABLE_BUTTON',
                  })
                : intl.formatMessage({
                    id: 'SCHEDULE.TIMETABLE.OVERBOOKED_GENERATE_ANYWAY_BUTTON',
                  })}
            </Button>
          )}
        </div>
      </Modal.Footer>
    </Modal>
  )
}

export default OverbookedTeachersModal
