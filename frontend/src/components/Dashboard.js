import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';
import NoteList from './NoteList';
import NoteModal from './NoteModal';
import { FaChartBar, FaFilter, FaSort, FaSearch } from 'react-icons/fa';
import './Dashboard.css';

const Dashboard = () => {
  const { user, logout } = useAuth();
  const [notes, setNotes] = useState([]);
  const [categories, setCategories] = useState([]);
  const [tags, setTags] = useState([]);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [selectedCategory, setSelectedCategory] = useState('');
  const [selectedPriority, setSelectedPriority] = useState('');
  const [selectedStatus, setSelectedStatus] = useState('');
  const [selectedTag, setSelectedTag] = useState('');
  const [showArchived, setShowArchived] = useState(false);
  const [showPinned, setShowPinned] = useState(false);
  const [sortBy, setSortBy] = useState('created_at');
  const [sortOrder, setSortOrder] = useState('DESC');
  const [editingNote, setEditingNote] = useState(null);
  const [showModal, setShowModal] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [showFilters, setShowFilters] = useState(false);
  const [showStats, setShowStats] = useState(false);

  useEffect(() => {
    fetchNotes();
    fetchCategories();
    fetchTags();
    fetchStats();
  }, [selectedCategory, selectedPriority, selectedStatus, selectedTag, showArchived, showPinned, sortBy, sortOrder]);

  const fetchNotes = async () => {
    try {
      setLoading(true);
      const params = {
        sortBy,
        sortOrder
      };
      if (selectedCategory) params.category = selectedCategory;
      if (selectedPriority) params.priority = selectedPriority;
      if (selectedStatus) params.status = selectedStatus;
      if (selectedTag) params.tag = selectedTag;
      if (showArchived) params.archived = 'true';
      if (showPinned) params.pinned = 'true';
      
      const response = await api.get('/notes', { params });
      setNotes(response.data);
    } catch (error) {
      console.error('Error fetching notes:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchCategories = async () => {
    try {
      const response = await api.get('/notes/categories');
      setCategories(response.data);
    } catch (error) {
      console.error('Error fetching categories:', error);
    }
  };

  const fetchTags = async () => {
    try {
      const response = await api.get('/notes/tags');
      setTags(response.data);
    } catch (error) {
      console.error('Error fetching tags:', error);
    }
  };

  const fetchStats = async () => {
    try {
      const response = await api.get('/notes/stats');
      setStats(response.data);
    } catch (error) {
      console.error('Error fetching stats:', error);
    }
  };

  const handleCreateNote = async (noteData) => {
    try {
      const response = await api.post('/notes', noteData);
      setNotes([response.data, ...notes]);
      if (noteData.category && !categories.includes(noteData.category)) {
        setCategories([...categories, noteData.category]);
      }
      await fetchTags();
      await fetchStats();
      setShowModal(false);
    } catch (error) {
      console.error('Error creating note:', error);
      throw error;
    }
  };

  const handleUpdateNote = async (id, noteData) => {
    try {
      const response = await api.put(`/notes/${id}`, noteData);
      setNotes(notes.map(note => note.id === id ? response.data : note));
      if (noteData.category && !categories.includes(noteData.category)) {
        setCategories([...categories, noteData.category]);
      }
      await fetchTags();
      await fetchStats();
      setEditingNote(null);
      setShowModal(false);
    } catch (error) {
      console.error('Error updating note:', error);
      throw error;
    }
  };

  const handleDeleteNote = async (id) => {
    if (window.confirm('Are you sure you want to delete this note?')) {
      try {
        await api.delete(`/notes/${id}`);
        setNotes(notes.filter(note => note.id !== id));
        await fetchStats();
      } catch (error) {
        console.error('Error deleting note:', error);
      }
    }
  };

  const handleArchiveNote = async (id, isArchived) => {
    try {
      const response = await api.put(`/notes/${id}`, { is_archived: !isArchived });
      setNotes(notes.map(note => note.id === id ? response.data : note));
      await fetchStats();
    } catch (error) {
      console.error('Error archiving note:', error);
    }
  };

  const handlePinNote = async (id, isPinned) => {
    try {
      const response = await api.put(`/notes/${id}`, { is_pinned: !isPinned });
      setNotes(notes.map(note => note.id === id ? response.data : note));
    } catch (error) {
      console.error('Error pinning note:', error);
    }
  };

  const clearFilters = () => {
    setSelectedCategory('');
    setSelectedPriority('');
    setSelectedStatus('');
    setSelectedTag('');
    setShowArchived(false);
    setShowPinned(false);
    setSearchTerm('');
  };

  const openCreateModal = () => {
    setEditingNote(null);
    setShowModal(true);
  };

  const openEditModal = (note) => {
    setEditingNote(note);
    setShowModal(true);
  };

  const filteredNotes = notes.filter(note => {
    if (!searchTerm) return true;
    const searchLower = searchTerm.toLowerCase();
    const titleMatch = note.title?.toLowerCase().includes(searchLower);
    const contentMatch = note.content?.toLowerCase().includes(searchLower);
    const tagMatch = note.tags?.some(tag => 
      (tag.name || tag).toLowerCase().includes(searchLower)
    );
    return titleMatch || contentMatch || tagMatch;
  });

  const activeFiltersCount = [
    selectedCategory,
    selectedPriority,
    selectedStatus,
    selectedTag,
    showArchived,
    showPinned
  ].filter(Boolean).length;

  return (
    <div className="dashboard">
      <header className="dashboard-header">
        <div className="container">
          <div className="header-content">
            <div className="header-left">
              <h1>📝 Notes</h1>
              {stats && (
                <span className="notes-count">
                  {stats.active_notes} active notes
                </span>
              )}
            </div>
            <div className="header-actions">
              <button
                onClick={() => setShowStats(!showStats)}
                className="btn-icon-header"
                title="View Statistics"
              >
                <FaChartBar /> Stats
              </button>
              <span className="user-greeting">Welcome, {user?.username || 'User'}!</span>
              <button onClick={logout} className="btn btn-secondary">Logout</button>
            </div>
          </div>
        </div>
      </header>

      <main className="dashboard-main">
        <div className="container">
          {showStats && stats && (
            <div className="stats-panel">
              <div className="stat-card">
                <div className="stat-value">{stats.total_notes}</div>
                <div className="stat-label">Total Notes</div>
              </div>
              <div className="stat-card">
                <div className="stat-value">{stats.active_notes}</div>
                <div className="stat-label">Active</div>
              </div>
              <div className="stat-card">
                <div className="stat-value">{stats.pinned_notes}</div>
                <div className="stat-label">Pinned</div>
              </div>
              <div className="stat-card">
                <div className="stat-value">{stats.urgent_notes}</div>
                <div className="stat-label">Urgent</div>
              </div>
              <div className="stat-card">
                <div className="stat-value">{stats.completed_notes}</div>
                <div className="stat-label">Completed</div>
              </div>
              {stats.total_words > 0 && (
                <div className="stat-card">
                  <div className="stat-value">{stats.total_words.toLocaleString()}</div>
                  <div className="stat-label">Words</div>
                </div>
              )}
            </div>
          )}

          <div className="dashboard-controls">
            <div className="controls-left">
              <div className="search-wrapper">
                <FaSearch className="search-icon" />
                <input
                  type="text"
                  placeholder="Search notes, tags, content..."
                  className="search-input"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                />
              </div>
              
              <button
                onClick={() => setShowFilters(!showFilters)}
                className="btn-filter-toggle"
                title="Toggle Filters"
              >
                <FaFilter /> Filters {activeFiltersCount > 0 && `(${activeFiltersCount})`}
              </button>

              {activeFiltersCount > 0 && (
                <button onClick={clearFilters} className="btn-clear-filters">
                  Clear All
                </button>
              )}
            </div>

            <div className="controls-right">
              <div className="sort-controls">
                <FaSort />
                <select
                  className="sort-select"
                  value={`${sortBy}-${sortOrder}`}
                  onChange={(e) => {
                    const [by, order] = e.target.value.split('-');
                    setSortBy(by);
                    setSortOrder(order);
                  }}
                >
                  <option value="created_at-DESC">Newest First</option>
                  <option value="created_at-ASC">Oldest First</option>
                  <option value="updated_at-DESC">Recently Updated</option>
                  <option value="title-ASC">Title A-Z</option>
                  <option value="title-DESC">Title Z-A</option>
                  <option value="priority-DESC">Priority High-Low</option>
                  <option value="due_date-ASC">Due Date</option>
                </select>
              </div>
              <button onClick={openCreateModal} className="btn btn-primary">
                + New Note
              </button>
            </div>
          </div>

          {showFilters && (
            <div className="filters-panel">
              <div className="filter-group">
                <label>Category</label>
                <select
                  className="filter-select"
                  value={selectedCategory}
                  onChange={(e) => setSelectedCategory(e.target.value)}
                >
                  <option value="">All Categories</option>
                  {categories.map(cat => (
                    <option key={cat} value={cat}>{cat}</option>
                  ))}
                </select>
              </div>

              <div className="filter-group">
                <label>Priority</label>
                <select
                  className="filter-select"
                  value={selectedPriority}
                  onChange={(e) => setSelectedPriority(e.target.value)}
                >
                  <option value="">All Priorities</option>
                  <option value="low">Low</option>
                  <option value="normal">Normal</option>
                  <option value="high">High</option>
                  <option value="urgent">Urgent</option>
                </select>
              </div>

              <div className="filter-group">
                <label>Status</label>
                <select
                  className="filter-select"
                  value={selectedStatus}
                  onChange={(e) => setSelectedStatus(e.target.value)}
                >
                  <option value="">All Status</option>
                  <option value="active">Active</option>
                  <option value="completed">Completed</option>
                  <option value="on-hold">On Hold</option>
                </select>
              </div>

              <div className="filter-group">
                <label>Tag</label>
                <select
                  className="filter-select"
                  value={selectedTag}
                  onChange={(e) => setSelectedTag(e.target.value)}
                >
                  <option value="">All Tags</option>
                  {tags.map(tag => (
                    <option key={tag.id} value={tag.name}>{tag.name}</option>
                  ))}
                </select>
              </div>

              <div className="filter-group checkbox-group">
                <label className="checkbox-label">
                  <input
                    type="checkbox"
                    checked={showArchived}
                    onChange={(e) => setShowArchived(e.target.checked)}
                  />
                  Show Archived
                </label>
                <label className="checkbox-label">
                  <input
                    type="checkbox"
                    checked={showPinned}
                    onChange={(e) => setShowPinned(e.target.checked)}
                  />
                  Show Pinned Only
                </label>
              </div>
            </div>
          )}

          {loading ? (
            <div className="loading">Loading notes...</div>
          ) : filteredNotes.length === 0 ? (
            <div className="empty-state">
              <p>{searchTerm || activeFiltersCount > 0 ? 'No notes match your filters.' : 'No notes yet. Create your first note to get started!'}</p>
            </div>
          ) : (
            <NoteList
              notes={filteredNotes}
              onEdit={openEditModal}
              onDelete={handleDeleteNote}
              onArchive={handleArchiveNote}
              onPin={handlePinNote}
            />
          )}

          {showModal && (
            <NoteModal
              note={editingNote}
              categories={categories}
              tags={tags}
              onClose={() => {
                setShowModal(false);
                setEditingNote(null);
              }}
              onSave={editingNote ? handleUpdateNote : handleCreateNote}
            />
          )}
        </div>
      </main>
    </div>
  );
};

export default Dashboard;
