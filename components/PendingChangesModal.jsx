import React from 'react'
import { Modal, Button, Table, Badge } from 'react-bootstrap'
import { useIntl } from 'react-intl'
import { dayMapping } from './utils'

const PendingChangesModal = ({ show, onHide, pendingChanges, onDiscardChange, onCommitChanges }) => {
  const intl = useIntl()
  
  // Helper function to create a comparison display for updated fields
  const renderComparisonCell = (previousValue, updatedValue) => {
    if (previousValue === updatedValue) return updatedValue;
    
    return (
      <div>
        <div className="text-muted text-decoration-line-through mb-1">{previousValue}</div>
        <div>{updatedValue}</div>
      </div>
    );
  };
  
  return (
    <Modal show={show} onHide={onHide} centered size="xl" className="timetable-pending-modal">
      <Modal.Header closeButton>
        <Modal.Title>Pending Changes ({pendingChanges.length})</Modal.Title>
      </Modal.Header>
      <Modal.Body>
        {pendingChanges.length === 0 ? (
          <div className="text-center py-4">
            <p className="mb-0">No pending changes</p>
          </div>
        ) : (
          <div className="table-responsive">
            <Table striped bordered hover className="align-middle">
              <thead className="bg-light">
                <tr>
                  <th style={{width: '80px'}}>Type</th>
                  <th>Subject</th>
                  <th>Teacher</th>
                  <th>Class</th>
                  <th style={{width: '100px'}}>Day</th>
                  <th style={{width: '160px'}}>Time</th>
                  <th style={{width: '120px'}}>Room</th>
                  <th style={{width: '100px'}}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {pendingChanges.map((change) => (
                  <tr key={change.tempId} className={change.changeType === 'delete' ? 'bg-light-danger' : ''}>
                    <td className="text-center">
                      {change.changeType === 'new' && (
                        <Badge pill bg="success" className="py-1 px-2">New</Badge>
                      )}
                      {change.changeType === 'update' && (
                        <Badge pill bg="primary" className="py-1 px-2">Update</Badge>
                      )}
                      {change.changeType === 'delete' && (
                        <Badge pill bg="danger" className="py-1 px-2">Delete</Badge>
                      )}
                    </td>
                    
                    {/* Subject */}
                    <td>
                      {change.changeType === 'update' && change.previousEvent ? 
                        renderComparisonCell(change.previousEvent.subjectName, change.event.subjectName) :
                        (change.changeType === 'delete' ? <s>{change.event.subjectName}</s> : change.event.subjectName)
                      }
                    </td>
                    
                    {/* Teacher */}
                    <td>
                      {change.changeType === 'update' && change.previousEvent ? 
                        renderComparisonCell(change.previousEvent.teacherName, change.event.teacherName) :
                        (change.changeType === 'delete' ? <s>{change.event.teacherName}</s> : change.event.teacherName)
                      }
                    </td>
                    
                    {/* Class */}
                    <td>
                      {change.changeType === 'update' && change.previousEvent ? 
                        renderComparisonCell(change.previousEvent.className, change.event.className) :
                        (change.changeType === 'delete' ? <s>{change.event.className}</s> : change.event.className)
                      }
                    </td>
                    
                    {/* Day */}
                    <td>
                      {change.changeType === 'update' && change.previousEvent ? 
                        renderComparisonCell(dayMapping[change.previousEvent.day], dayMapping[change.event.day]) :
                        (change.changeType === 'delete' ? <s>{dayMapping[change.event.day]}</s> : dayMapping[change.event.day])
                      }
                    </td>
                    
                    {/* Time */}
                    <td>
                      {change.changeType === 'update' && change.previousEvent ? 
                        renderComparisonCell(
                          `${change.previousEvent.startTime} - ${change.previousEvent.endTime}`,
                          `${change.event.startTime} - ${change.event.endTime}`
                        ) :
                        (change.changeType === 'delete' ? 
                          <s>{change.event.startTime} - {change.event.endTime}</s> : 
                          <>{change.event.startTime} - {change.event.endTime}</>
                        )
                      }
                    </td>
                    
                    {/* Room */}
                    <td>
                      {change.changeType === 'update' && change.previousEvent ? 
                        renderComparisonCell(change.previousEvent.roomName || '-', change.event.roomName || '-') :
                        (change.changeType === 'delete' ? <s>{change.event.roomName || '-'}</s> : (change.event.roomName || '-'))
                      }
                    </td>
                    
                    {/* Actions */}
                    <td>
                      <Button 
                        variant="outline-danger" 
                        size="sm" 
                        onClick={() => onDiscardChange(change.tempId)}
                      >
                        Discard
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </Table>
          </div>
        )}
      </Modal.Body>
      <Modal.Footer>
        <Button variant="secondary" onClick={onHide}>
          Close
        </Button>
        <Button 
          variant="primary" 
          onClick={onCommitChanges}
          disabled={pendingChanges.length === 0}
        >
          Save All Changes
        </Button>
      </Modal.Footer>
    </Modal>
  )
}

export default PendingChangesModal