import React from 'react';
import { format, formatDistanceToNow, isPast, isToday } from 'date-fns';
import { FaThumbtack, FaTag, FaFlag, FaCheckCircle, FaClock, FaEdit, FaTrash, FaArchive, FaBox } from 'react-icons/fa';
import './NoteCard.css';

const NoteCard = ({ note, onEdit, onDelete, onArchive, onPin }) => {
  const formatDate = (dateString) => {
    if (!dateString) return null;
    const date = new Date(dateString);
    return format(date, 'MMM dd, yyyy');
  };

  const getRelativeDate = (dateString) => {
    if (!dateString) return null;
    const date = new Date(dateString);
    return formatDistanceToNow(date, { addSuffix: true });
  };

  const truncateContent = (content, maxLength = 150) => {
    if (!content) return '';
    // Strip HTML tags if present
    const tempDiv = document.createElement('div');
    tempDiv.innerHTML = content;
    const plainText = tempDiv.textContent || tempDiv.innerText || '';
    return plainText.length > maxLength
      ? plainText.substring(0, maxLength) + '...'
      : plainText;
  };

  const priorityConfig = {
    low: { color: '#6c757d', label: 'Low', icon: FaFlag },
    normal: { color: '#17a2b8', label: 'Normal', icon: FaFlag },
    high: { color: '#ffc107', label: 'High', icon: FaFlag },
    urgent: { color: '#dc3545', label: 'Urgent', icon: FaFlag }
  };

  const statusConfig = {
    active: { color: '#28a745', label: 'Active', icon: FaClock },
    completed: { color: '#6c757d', label: 'Completed', icon: FaCheckCircle },
    'on-hold': { color: '#ffc107', label: 'On Hold', icon: FaClock }
  };

  const priority = priorityConfig[note.priority] || priorityConfig.normal;
  const status = statusConfig[note.status] || statusConfig.active;
  const PriorityIcon = priority.icon;
  const StatusIcon = status.icon;

  const dueDate = note.due_date ? new Date(note.due_date) : null;
  const isOverdue = dueDate && isPast(dueDate) && !note.status === 'completed';
  const isDueToday = dueDate && isToday(dueDate);

  const cardStyle = {
    borderLeft: `4px solid ${note.color || '#667eea'}`,
    backgroundColor: note.color && note.color !== '#ffffff' ? `${note.color}15` : 'white'
  };

  return (
    <div 
      className={`note-card ${note.is_archived ? 'archived' : ''} ${note.is_pinned ? 'pinned' : ''}`}
      style={cardStyle}
    >
      {note.is_pinned && (
        <div className="note-pin-indicator">
          <FaThumbtack />
        </div>
      )}

      <div className="note-header">
        {note.category && (
          <span className="note-category">{note.category}</span>
        )}
        <div className="note-badges">
          {note.is_archived && (
            <span className="note-badge archived">
              <FaBox /> Archived
            </span>
          )}
          {note.status && (
            <span className="note-badge status" style={{ backgroundColor: `${status.color}20`, color: status.color }}>
              <StatusIcon /> {status.label}
            </span>
          )}
        </div>
      </div>
      
      <h3 className="note-title">{note.title}</h3>
      
      <p className="note-content" dangerouslySetInnerHTML={{ __html: truncateContent(note.content || note.rich_content, 120) }} />
      
      {note.tags && note.tags.length > 0 && (
        <div className="note-tags">
          {note.tags.map((tag, index) => (
            <span 
              key={index} 
              className="note-tag"
              style={{ backgroundColor: tag.color || '#667eea' }}
            >
              <FaTag /> {tag.name || tag}
            </span>
          ))}
        </div>
      )}

      <div className="note-metadata">
        {note.priority && (
          <span className="note-priority" style={{ color: priority.color }}>
            <PriorityIcon /> {priority.label}
          </span>
        )}
        {dueDate && (
          <span className={`note-due-date ${isOverdue ? 'overdue' : ''} ${isDueToday ? 'due-today' : ''}`}>
            <FaClock /> Due {isDueToday ? 'Today' : formatDate(note.due_date)}
          </span>
        )}
        {note.word_count > 0 && (
          <span className="note-word-count">
            {note.word_count} words
          </span>
        )}
      </div>
      
      <div className="note-footer">
        <span className="note-date">{getRelativeDate(note.created_at)}</span>
        <div className="note-actions">
          {onPin && (
            <button
              onClick={() => onPin(note.id, note.is_pinned)}
              className="btn-icon"
              title={note.is_pinned ? 'Unpin' : 'Pin'}
            >
              <FaThumbtack style={{ color: note.is_pinned ? '#667eea' : '#999' }} />
            </button>
          )}
          <button
            onClick={() => onArchive(note.id, note.is_archived)}
            className="btn-icon"
            title={note.is_archived ? 'Unarchive' : 'Archive'}
          >
            {note.is_archived ? <FaBox /> : <FaArchive />}
          </button>
          <button
            onClick={() => onEdit(note)}
            className="btn-icon"
            title="Edit"
          >
            <FaEdit />
          </button>
          <button
            onClick={() => onDelete(note.id)}
            className="btn-icon delete"
            title="Delete"
          >
            <FaTrash />
          </button>
        </div>
      </div>
    </div>
  );
};

export default NoteCard;
