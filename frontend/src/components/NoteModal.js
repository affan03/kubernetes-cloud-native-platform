import React, { useState, useEffect } from 'react';
import RichTextEditor from './RichTextEditor';
import { format } from 'date-fns';
import './NoteModal.css';

const NoteModal = ({ note, categories, tags: availableTags, onClose, onSave }) => {
  const [formData, setFormData] = useState({
    title: '',
    content: '',
    rich_content: null,
    category: '',
    priority: 'normal',
    status: 'active',
    color: '#ffffff',
    due_date: '',
    is_pinned: false,
    tags: []
  });
  const [richContent, setRichContent] = useState('');
  const [tagInput, setTagInput] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (note) {
      setFormData({
        title: note.title || '',
        content: note.content || '',
        rich_content: note.rich_content || null,
        category: note.category || '',
        priority: note.priority || 'normal',
        status: note.status || 'active',
        color: note.color || '#ffffff',
        due_date: note.due_date ? format(new Date(note.due_date), "yyyy-MM-dd'T'HH:mm") : '',
        is_pinned: note.is_pinned || false,
        tags: note.tags ? note.tags.map(t => t.name || t) : []
      });
      setRichContent(note.rich_content ? JSON.stringify(note.rich_content) : (note.content || ''));
    } else {
      setRichContent('');
    }
  }, [note]);

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData({
      ...formData,
      [name]: type === 'checkbox' ? checked : value
    });
    setError('');
  };

  const handleRichContentChange = (value) => {
    setRichContent(value);
    // Extract plain text from HTML for content field
    const tempDiv = document.createElement('div');
    tempDiv.innerHTML = value;
    const plainText = tempDiv.textContent || tempDiv.innerText || '';
    
    setFormData({
      ...formData,
      content: plainText,
      rich_content: value
    });
  };

  const handleAddTag = (e) => {
    if (e.key === 'Enter' && tagInput.trim()) {
      e.preventDefault();
      const tagName = tagInput.trim();
      if (!formData.tags.includes(tagName)) {
        setFormData({
          ...formData,
          tags: [...formData.tags, tagName]
        });
      }
      setTagInput('');
    }
  };

  const handleRemoveTag = (tagToRemove) => {
    setFormData({
      ...formData,
      tags: formData.tags.filter(tag => tag !== tagToRemove)
    });
  };

  const handleSelectTag = (tag) => {
    const tagName = tag.name || tag;
    if (!formData.tags.includes(tagName)) {
      setFormData({
        ...formData,
        tags: [...formData.tags, tagName]
      });
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!formData.title.trim()) {
      setError('Title is required');
      return;
    }

    setLoading(true);
    try {
      // Clean up the data before sending
      const submitData = {
        title: formData.title.trim(),
        content: formData.content || '',
        rich_content: (richContent && richContent.trim()) || null,
        category: formData.category?.trim() || null,
        priority: formData.priority || 'normal',
        status: formData.status || 'active',
        color: formData.color || '#ffffff',
        due_date: formData.due_date || null,
        is_pinned: formData.is_pinned || false,
        tags: formData.tags || []
      };
      
      // Remove null/empty values for optional fields
      if (!submitData.category) delete submitData.category;
      if (!submitData.due_date) delete submitData.due_date;
      if (!submitData.rich_content) delete submitData.rich_content;
      
      if (note) {
        await onSave(note.id, submitData);
      } else {
        await onSave(submitData);
      }
    } catch (err) {
      // Show validation errors from backend
      if (err.response?.data?.errors) {
        const errorMessages = err.response.data.errors.map(e => e.msg || e).join(', ');
        setError(errorMessages);
      } else {
        setError(err.response?.data?.error || 'Failed to save note. Please check your input.');
      }
    } finally {
      setLoading(false);
    }
  };

  const priorityColors = {
    low: '#6c757d',
    normal: '#17a2b8',
    high: '#ffc107',
    urgent: '#dc3545'
  };

  const statusColors = {
    active: '#28a745',
    completed: '#6c757d',
    'on-hold': '#ffc107'
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content enhanced-modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2>{note ? 'Edit Note' : 'Create New Note'}</h2>
          <button className="modal-close" onClick={onClose}>×</button>
        </div>

        <form onSubmit={handleSubmit}>
          {error && <div className="error-message">{error}</div>}

          <div className="form-row">
            <div className="form-group full-width">
              <label htmlFor="title">Title *</label>
              <input
                type="text"
                id="title"
                name="title"
                value={formData.title}
                onChange={handleChange}
                required
                autoFocus
                className="title-input"
              />
            </div>
          </div>

          <div className="form-row">
            <div className="form-group">
              <label htmlFor="priority">Priority</label>
              <select
                id="priority"
                name="priority"
                value={formData.priority}
                onChange={handleChange}
                style={{ borderLeft: `4px solid ${priorityColors[formData.priority]}` }}
              >
                <option value="low">Low</option>
                <option value="normal">Normal</option>
                <option value="high">High</option>
                <option value="urgent">Urgent</option>
              </select>
            </div>

            <div className="form-group">
              <label htmlFor="status">Status</label>
              <select
                id="status"
                name="status"
                value={formData.status}
                onChange={handleChange}
                style={{ borderLeft: `4px solid ${statusColors[formData.status]}` }}
              >
                <option value="active">Active</option>
                <option value="completed">Completed</option>
                <option value="on-hold">On Hold</option>
              </select>
            </div>

            <div className="form-group">
              <label htmlFor="color">Color</label>
              <div className="color-input-group">
                <input
                  type="color"
                  id="color"
                  name="color"
                  value={formData.color}
                  onChange={handleChange}
                  className="color-picker"
                />
                <input
                  type="text"
                  value={formData.color}
                  onChange={(e) => handleChange({ target: { name: 'color', value: e.target.value } })}
                  className="color-text"
                  pattern="^#[0-9A-Fa-f]{6}$"
                />
              </div>
            </div>
          </div>

          <div className="form-row">
            <div className="form-group">
              <label htmlFor="category">Category</label>
              <input
                type="text"
                id="category"
                name="category"
                value={formData.category}
                onChange={handleChange}
                list="categories"
                placeholder="Enter or select a category"
              />
              <datalist id="categories">
                {categories.map(cat => (
                  <option key={cat} value={cat} />
                ))}
              </datalist>
            </div>

            <div className="form-group">
              <label htmlFor="due_date">Due Date</label>
              <input
                type="datetime-local"
                id="due_date"
                name="due_date"
                value={formData.due_date}
                onChange={handleChange}
              />
            </div>
          </div>

          <div className="form-group">
            <label>Tags</label>
            <div className="tags-input-container">
              <input
                type="text"
                className="tag-input"
                placeholder="Type and press Enter to add tags"
                value={tagInput}
                onChange={(e) => setTagInput(e.target.value)}
                onKeyDown={handleAddTag}
                list="available-tags"
              />
              <datalist id="available-tags">
                {availableTags && availableTags.map(tag => (
                  <option key={tag.id || tag} value={tag.name || tag} />
                ))}
              </datalist>
              
              {availableTags && availableTags.length > 0 && (
                <div className="available-tags">
                  <span className="tags-label">Available:</span>
                  {availableTags.map(tag => {
                    const tagName = tag.name || tag;
                    return (
                      <button
                        key={tag.id || tag}
                        type="button"
                        className="tag-chip available"
                        onClick={() => handleSelectTag(tag)}
                        style={{ backgroundColor: tag.color || '#667eea' }}
                      >
                        {tagName}
                      </button>
                    );
                  })}
                </div>
              )}

              <div className="selected-tags">
                {formData.tags.map((tag, index) => (
                  <span key={index} className="tag-chip selected">
                    {tag}
                    <button
                      type="button"
                      className="tag-remove"
                      onClick={() => handleRemoveTag(tag)}
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>
            </div>
          </div>

          <div className="form-group">
            <label>
              <input
                type="checkbox"
                name="is_pinned"
                checked={formData.is_pinned}
                onChange={handleChange}
              />
              Pin this note
            </label>
          </div>

          <div className="form-group">
            <label htmlFor="content">Content</label>
            <RichTextEditor
              value={richContent}
              onChange={handleRichContentChange}
              placeholder="Start writing your note..."
            />
          </div>

          <div className="modal-actions">
            <button type="button" className="btn btn-secondary" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={loading}>
              {loading ? 'Saving...' : note ? 'Update Note' : 'Create Note'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default NoteModal;
