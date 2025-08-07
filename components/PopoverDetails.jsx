import {Button, Col, Modal, Row} from 'react-bootstrap'
import {useIntl} from 'react-intl'

const days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']
// eslint-disable-next-line react/prop-types
export const PopoverDetails = ({popoverInfo, handleClosePopover}) => {
  const intl = useIntl()
  if (!popoverInfo) return null

  return (
    <Modal show={Boolean(popoverInfo)} onHide={handleClosePopover} size='lg'>
      <Modal.Header closeButton>
        <Modal.Title>{intl.formatMessage({id: 'SCHEDULE.TIMETABLE.EVENT_TITLE'})}</Modal.Title>
      </Modal.Header>
      <Modal.Body>
        <Row>
          <Col xs={12}>
            <div
              style={{
                backgroundColor: '#ea7a57',
                borderRadius: '6px',
                color: 'white',
                fontSize: '16px',
                fontWeight: 'bold',
                padding: '10px',
                marginBottom: '8px',
              }}
            >
              {/* eslint-disable-next-line react/prop-types */}
              {popoverInfo.event.subjectName}
            </div>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                padding: '8px 0',
                fontSize: '14px',
              }}
            >
              {/* eslint-disable-next-line react/prop-types */}
              Room: {popoverInfo.event.roomName} / Class: {popoverInfo.event.className}
            </div>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                padding: '8px 0',
                fontSize: '14px',
              }}
            >
              {/* eslint-disable-next-line react/prop-types */}
              {days[popoverInfo.event.day - 1]} ({popoverInfo.event.startTime} -{' '}
              {/* eslint-disable-next-line react/prop-types */}
              {popoverInfo.event.endTime})
            </div>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                padding: '8px 0',
                fontSize: '14px',
              }}
            >
              {/* eslint-disable-next-line react/prop-types */}
              {popoverInfo.event.teacherName}
            </div>
          </Col>
        </Row>
      </Modal.Body>
      <Modal.Footer>
        <Button variant='secondary' onClick={handleClosePopover}>
          {intl.formatMessage({id: 'GENERAL.CLOSE'})}
        </Button>
      </Modal.Footer>
    </Modal>
  )
}
