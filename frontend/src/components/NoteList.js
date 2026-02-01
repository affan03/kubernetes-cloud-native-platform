import React from 'react';
import NoteCard from './NoteCard';
import './NoteList.css';

const NoteList = ({ notes, onEdit, onDelete, onArchive, onPin }) => {
  if (notes.length === 0) {
    return (
      <div className="empty-state">
        <p>No notes found. Create your first note to get started!</p>
      </div>
    );
  }

  return (
    <div className="note-list">
      {notes.map(note => (
        <NoteCard
          key={note.id}
          note={note}
          onEdit={onEdit}
          onDelete={onDelete}
          onArchive={onArchive}
          onPin={onPin}
        />
      ))}
    </div>
  );
};

export default NoteList;

