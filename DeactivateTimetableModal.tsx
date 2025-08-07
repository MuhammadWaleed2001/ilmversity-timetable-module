import React from 'react'
import {Button, Modal} from 'react-bootstrap'
import {useIntl} from 'react-intl'

interface Props {
  show: boolean
  onClose: () => void
  onConfirm: () => void
  selectedBranch?: {name: string} | null
  selectedLevel?: {name: string} | null
  selectedDuration?: {period: string; start_date: string; end_date: string} | null
  version?: {version_number: number} | null
}

const DeactivateTimetableModal: React.FC<Props> = ({
  show,
  onClose,
  onConfirm,
  selectedBranch,
  selectedLevel,
  selectedDuration,
  version,
}) => {
  const intl = useIntl()

  return (
    <Modal show={show} onHide={onClose} size='lg' backdrop='static'>
      <Modal.Header closeButton>
        <Modal.Title>
          <i className='fas fa-exclamation-triangle text-warning me-2'></i>
          {intl.formatMessage({id: 'SCHEDULE.TIMETABLE.AI.DEACTIVATE_TITLE'})}
        </Modal.Title>
      </Modal.Header>

      <Modal.Body>
        <div className='text-start'>
          <div className='alert alert-light border-warning mb-4'>
            <div className='d-flex align-items-center'>
              <i className='fas fa-exclamation-triangle text-warning me-3 fs-4'></i>
              <div>
                <strong className='text-dark'>
                  {intl.formatMessage({id: 'SCHEDULE.TIMETABLE.AI.DEACTIVATE_WARNING_TEXT'})}
                </strong>
                <div className='text-muted small mt-1'>
                  {intl.formatMessage({id: 'SCHEDULE.TIMETABLE.AI.DEACTIVATE_WARNING_SUBTITLE'})}
                </div>
              </div>
            </div>
          </div>

          <div className='card border-0 shadow-sm mb-4 bg-light'>
            <div className='card-body p-4'>
              <h6 className='card-title mb-4 fw-semibold text-primary'>
                <i className='fas fa-info-circle me-2'></i>
                {intl.formatMessage({id: 'SCHEDULE.TIMETABLE.AI.TIMETABLE_INFORMATION'})}
              </h6>

              <div>
                <div className='d-flex justify-content-between align-items-center py-1 border-bottom border-light'>
                  <span className='fw-semibold text-muted'>
                    {intl.formatMessage({id: 'SCHEDULE.TIMETABLE.AI.ACADEMIC_BRANCH'})}:
                  </span>
                  <span className='text-dark fw-medium text-end flex-shrink-0 ms-2'>
                    {selectedBranch?.name || intl.formatMessage({id: 'COMMON.NOT_AVAILABLE'})}
                  </span>
                </div>
              </div>

              <div>
                <div className='d-flex justify-content-between align-items-center py-1 border-bottom border-light'>
                  <span className='fw-semibold text-muted'>
                    {intl.formatMessage({id: 'SCHEDULE.TIMETABLE.AI.EDUCATION_LEVEL'})}:
                  </span>
                  <span className='text-dark fw-medium text-end flex-shrink-0 ms-2'>
                    {selectedLevel?.name || intl.formatMessage({id: 'COMMON.NOT_AVAILABLE'})}
                  </span>
                </div>
              </div>

              <div>
                <div className='d-flex justify-content-between align-items-center py-1 border-bottom border-light'>
                  <span className='fw-semibold text-muted'>
                    {intl.formatMessage({id: 'SCHEDULE.TIMETABLE.AI.ACADEMIC_PERIOD'})}:
                  </span>
                  <span className='text-dark fw-medium text-end flex-shrink-0 ms-2'>
                    {selectedDuration?.period || intl.formatMessage({id: 'COMMON.NOT_AVAILABLE'})}
                  </span>
                </div>
              </div>

              <div>
                <div className='d-flex justify-content-between align-items-center py-1 border-bottom border-light'>
                  <span className='fw-semibold text-muted'>
                    {intl.formatMessage({id: 'SCHEDULE.TIMETABLE.AI.VERSION'})}:
                  </span>
                  <span className='badge bg-danger text-white fw-semibold px-3 py-2 rounded-pill'>
                    V{version?.version_number}
                  </span>
                </div>
              </div>

              <div className='mt-3 pt-2 border-top border-2'>
                <div className='d-flex justify-content-between align-items-center py-1'>
                  <span className='fw-semibold text-muted'>
                    {intl.formatMessage({id: 'SCHEDULE.TIMETABLE.AI.DATE_RANGE'})}:
                  </span>
                  <span className='text-dark fw-medium text-end'>
                    {selectedDuration?.start_date} — {selectedDuration?.end_date}
                  </span>
                </div>
              </div>
            </div>
          </div>

          <div className='alert alert-warning mb-3' role='alert'>
            <div className='d-flex align-items-start'>
              <i className='fas fa-exclamation-triangle text-warning me-3 mt-1'></i>
              <div>
                <h6 className='alert-heading mb-2 fw-semibold'>
                  {intl.formatMessage({id: 'SCHEDULE.TIMETABLE.AI.DEACTIVATION_IMPACT'})}
                </h6>
                <ul className='mb-0 ps-3'>
                  <li className='mb-1'>
                    {intl.formatMessage({
                      id: 'SCHEDULE.TIMETABLE.AI.IMPACT_REMOVED_FROM_SCHEDULING',
                    })}
                  </li>
                  <li className='mb-1'>
                    {intl.formatMessage({id: 'SCHEDULE.TIMETABLE.AI.IMPACT_NO_ACCESS'})}
                  </li>
                  <li className='mb-1'>
                    {intl.formatMessage({id: 'SCHEDULE.TIMETABLE.AI.IMPACT_ACTIVITIES_SUSPENDED'})}
                  </li>
                  <li className='mb-0'>
                    {intl.formatMessage({id: 'SCHEDULE.TIMETABLE.AI.IMPACT_OPERATIONS_AFFECTED'})}
                  </li>
                </ul>
              </div>
            </div>
          </div>
        </div>
      </Modal.Body>

      <Modal.Footer className='d-flex justify-content-between'>
        <Button variant='outline-secondary' onClick={onClose} className='px-4'>
          <i className='fas fa-arrow-left me-2'></i>
          {intl.formatMessage({id: 'SCHEDULE.TIMETABLE.AI.KEEP_ACTIVE'})}
        </Button>
        <Button variant='danger' onClick={onConfirm} className='px-4'>
          <i className='fas fa-power-off me-2'></i>
          {intl.formatMessage({id: 'SCHEDULE.TIMETABLE.AI.PROCEED_DEACTIVATION'})}
        </Button>
      </Modal.Footer>
    </Modal>
  )
}

export default DeactivateTimetableModal
