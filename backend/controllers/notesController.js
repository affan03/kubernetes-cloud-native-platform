const pool = require('../config/database');
const { validationResult } = require('express-validator');

// Helper function to calculate word count
const calculateWordCount = (text) => {
  if (!text) return 0;
  return text.trim().split(/\s+/).filter(word => word.length > 0).length;
};

// Helper function to get tags for a note
const getNoteTags = async (noteId) => {
  const result = await pool.query(
    `SELECT t.id, t.name, t.color 
     FROM tags t 
     INNER JOIN note_tags nt ON t.id = nt.tag_id 
     WHERE nt.note_id = $1`,
    [noteId]
  );
  return result.rows;
};

const getAllNotes = async (req, res) => {
  try {
    const { category, archived, priority, status, tag, sortBy = 'created_at', sortOrder = 'DESC', pinned } = req.query;
    
    let query = `
      SELECT n.*, 
             COALESCE(
               json_agg(
                 json_build_object('id', t.id, 'name', t.name, 'color', t.color)
               ) FILTER (WHERE t.id IS NOT NULL),
               '[]'
             ) as tags
      FROM notes n
      LEFT JOIN note_tags nt ON n.id = nt.note_id
      LEFT JOIN tags t ON nt.tag_id = t.id
      WHERE n.user_id = $1
    `;
    
    const params = [req.user.id];
    let paramIndex = 2;

    if (category) {
      query += ` AND n.category = $${paramIndex}`;
      params.push(category);
      paramIndex++;
    }

    if (archived !== undefined) {
      query += ` AND n.is_archived = $${paramIndex}`;
      params.push(archived === 'true');
      paramIndex++;
    }

    if (priority) {
      query += ` AND n.priority = $${paramIndex}`;
      params.push(priority);
      paramIndex++;
    }

    if (status) {
      query += ` AND n.status = $${paramIndex}`;
      params.push(status);
      paramIndex++;
    }

    if (pinned !== undefined) {
      query += ` AND n.is_pinned = $${paramIndex}`;
      params.push(pinned === 'true');
      paramIndex++;
    }

    query += ` GROUP BY n.id`;

    if (tag) {
      query += ` HAVING COUNT(CASE WHEN t.name = $${paramIndex} THEN 1 END) > 0`;
      params.push(tag);
      paramIndex++;
    }

    // Validate sortBy to prevent SQL injection
    const validSortColumns = ['created_at', 'updated_at', 'title', 'priority', 'due_date'];
    const sortColumn = validSortColumns.includes(sortBy) ? sortBy : 'created_at';
    const order = sortOrder.toUpperCase() === 'ASC' ? 'ASC' : 'DESC';
    
    query += ` ORDER BY n.is_pinned DESC, n.${sortColumn} ${order}`;

    const result = await pool.query(query, params);
    
    // Parse JSON tags for each note (rich_content is now TEXT, so no parsing needed)
    const notes = result.rows.map(note => {
      return {
        ...note,
        tags: typeof note.tags === 'string' ? JSON.parse(note.tags) : note.tags
      };
    });
    
    res.json(notes);
  } catch (error) {
    console.error('Get notes error:', error);
    res.status(500).json({ error: 'Server error fetching notes' });
  }
};

const getNoteById = async (req, res) => {
  try {
    const { id } = req.params;
    const result = await pool.query(
      'SELECT * FROM notes WHERE id = $1 AND user_id = $2',
      [id, req.user.id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Note not found' });
    }

    const note = result.rows[0];
    const tags = await getNoteTags(id);
    note.tags = tags;
    // rich_content is now TEXT, so no parsing needed

    res.json(note);
  } catch (error) {
    console.error('Get note error:', error);
    res.status(500).json({ error: 'Server error fetching note' });
  }
};

const createNote = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    // Verify user exists in database
    const userCheck = await pool.query('SELECT id FROM users WHERE id = $1', [req.user.id]);
    if (userCheck.rows.length === 0) {
      return res.status(401).json({ 
        error: 'User not found. Please log out and log in again.',
        code: 'USER_NOT_FOUND'
      });
    }

    const { 
      title, 
      content, 
      rich_content,
      category, 
      priority = 'normal',
      status = 'active',
      color = '#ffffff',
      due_date,
      is_pinned = false,
      tags = []
    } = req.body;

    const wordCount = calculateWordCount(content);
    // Handle rich_content - store as TEXT (HTML string)
    let richContentValue = null;
    if (rich_content) {
      if (typeof rich_content === 'string') {
        richContentValue = rich_content; // Store HTML string directly
      } else {
        richContentValue = JSON.stringify(rich_content); // Convert object to JSON string
      }
    }

    const result = await pool.query(
      `INSERT INTO notes (
        user_id, title, content, rich_content, category, priority, status, 
        color, due_date, is_pinned, word_count
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11) RETURNING *`,
      [
        req.user.id, 
        title, 
        content || '', 
        richContentValue,
        category || null, 
        priority,
        status,
        color,
        due_date || null,
        is_pinned,
        wordCount
      ]
    );

    const note = result.rows[0];

    // Handle tags
    if (tags && tags.length > 0) {
      await linkTagsToNote(note.id, tags, req.user.id);
      note.tags = await getNoteTags(note.id);
    } else {
      note.tags = [];
    }

    res.status(201).json(note);
  } catch (error) {
    console.error('Create note error:', error);
    console.error('Error details:', {
      message: error.message,
      code: error.code,
      detail: error.detail,
      hint: error.hint
    });
    res.status(500).json({ 
      error: 'Server error creating note',
      details: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
};

const updateNote = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { id } = req.params;
    const { 
      title, 
      content, 
      rich_content,
      category, 
      priority,
      status,
      color,
      due_date,
      is_archived,
      is_pinned,
      tags
    } = req.body;

    // Check if note exists and belongs to user
    const checkResult = await pool.query(
      'SELECT id FROM notes WHERE id = $1 AND user_id = $2',
      [id, req.user.id]
    );

    if (checkResult.rows.length === 0) {
      return res.status(404).json({ error: 'Note not found' });
    }

    // Build update query dynamically
    const updates = [];
    const values = [];
    let paramIndex = 1;

    if (title !== undefined) {
      updates.push(`title = $${paramIndex++}`);
      values.push(title);
    }
    if (content !== undefined) {
      updates.push(`content = $${paramIndex++}`);
      values.push(content);
      updates.push(`word_count = $${paramIndex++}`);
      values.push(calculateWordCount(content));
    }
    if (rich_content !== undefined) {
      updates.push(`rich_content = $${paramIndex++}`);
      let richContentValue = null;
      if (rich_content) {
        if (typeof rich_content === 'string') {
          richContentValue = rich_content; // Store HTML string directly as TEXT
        } else {
          richContentValue = JSON.stringify(rich_content); // Convert object to JSON string
        }
      }
      values.push(richContentValue);
    }
    if (category !== undefined) {
      updates.push(`category = $${paramIndex++}`);
      values.push(category);
    }
    if (priority !== undefined) {
      updates.push(`priority = $${paramIndex++}`);
      values.push(priority);
    }
    if (status !== undefined) {
      updates.push(`status = $${paramIndex++}`);
      values.push(status);
    }
    if (color !== undefined) {
      updates.push(`color = $${paramIndex++}`);
      values.push(color);
    }
    if (due_date !== undefined) {
      updates.push(`due_date = $${paramIndex++}`);
      values.push(due_date || null);
    }
    if (is_archived !== undefined) {
      updates.push(`is_archived = $${paramIndex++}`);
      values.push(is_archived);
    }
    if (is_pinned !== undefined) {
      updates.push(`is_pinned = $${paramIndex++}`);
      values.push(is_pinned);
    }

    if (updates.length === 0 && !tags) {
      return res.status(400).json({ error: 'No fields to update' });
    }

    // Update note
    if (updates.length > 0) {
      values.push(id, req.user.id);
      const query = `UPDATE notes SET ${updates.join(', ')} WHERE id = $${paramIndex++} AND user_id = $${paramIndex} RETURNING *`;
      const result = await pool.query(query, values);
      
      // Handle tags if provided
      if (tags !== undefined) {
        await linkTagsToNote(id, tags, req.user.id);
      }
      
      const note = result.rows[0];
      note.tags = await getNoteTags(id);
      res.json(note);
    } else if (tags !== undefined) {
      // Only updating tags
      await linkTagsToNote(id, tags, req.user.id);
      const result = await pool.query('SELECT * FROM notes WHERE id = $1 AND user_id = $2', [id, req.user.id]);
      const note = result.rows[0];
      note.tags = await getNoteTags(id);
      res.json(note);
    }
  } catch (error) {
    console.error('Update note error:', error);
    res.status(500).json({ error: 'Server error updating note' });
  }
};

// Helper function to link tags to a note
const linkTagsToNote = async (noteId, tagNames, userId) => {
  // Remove existing tags
  await pool.query('DELETE FROM note_tags WHERE note_id = $1', [noteId]);

  if (!tagNames || tagNames.length === 0) {
    return;
  }

  // Get or create tags
  for (const tagName of tagNames) {
    if (!tagName || !tagName.trim()) continue;
    
    // Check if tag exists
    let tagResult = await pool.query(
      'SELECT id FROM tags WHERE user_id = $1 AND LOWER(name) = LOWER($2)',
      [userId, tagName.trim()]
    );

    let tagId;
    if (tagResult.rows.length === 0) {
      // Create new tag
      const newTag = await pool.query(
        'INSERT INTO tags (user_id, name) VALUES ($1, $2) RETURNING id',
        [userId, tagName.trim()]
      );
      tagId = newTag.rows[0].id;
    } else {
      tagId = tagResult.rows[0].id;
    }

    // Link tag to note
    await pool.query(
      'INSERT INTO note_tags (note_id, tag_id) VALUES ($1, $2) ON CONFLICT DO NOTHING',
      [noteId, tagId]
    );
  }
};

const deleteNote = async (req, res) => {
  try {
    const { id } = req.params;
    const result = await pool.query(
      'DELETE FROM notes WHERE id = $1 AND user_id = $2 RETURNING id',
      [id, req.user.id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Note not found' });
    }

    res.json({ message: 'Note deleted successfully' });
  } catch (error) {
    console.error('Delete note error:', error);
    res.status(500).json({ error: 'Server error deleting note' });
  }
};

const getCategories = async (req, res) => {
  try {
    const result = await pool.query(
      'SELECT DISTINCT category FROM notes WHERE user_id = $1 AND category IS NOT NULL ORDER BY category',
      [req.user.id]
    );
    res.json(result.rows.map(row => row.category));
  } catch (error) {
    console.error('Get categories error:', error);
    res.status(500).json({ error: 'Server error fetching categories' });
  }
};

const getTags = async (req, res) => {
  try {
    const result = await pool.query(
      'SELECT * FROM tags WHERE user_id = $1 ORDER BY name',
      [req.user.id]
    );
    res.json(result.rows);
  } catch (error) {
    console.error('Get tags error:', error);
    res.status(500).json({ error: 'Server error fetching tags' });
  }
};

const getStats = async (req, res) => {
  try {
    const stats = await pool.query(
      `SELECT 
        COUNT(*) as total_notes,
        COUNT(*) FILTER (WHERE is_archived = false) as active_notes,
        COUNT(*) FILTER (WHERE is_archived = true) as archived_notes,
        COUNT(*) FILTER (WHERE is_pinned = true) as pinned_notes,
        COUNT(*) FILTER (WHERE priority = 'urgent') as urgent_notes,
        COUNT(*) FILTER (WHERE status = 'completed') as completed_notes,
        SUM(word_count) as total_words
      FROM notes WHERE user_id = $1`,
      [req.user.id]
    );

    const categoryStats = await pool.query(
      `SELECT category, COUNT(*) as count 
       FROM notes 
       WHERE user_id = $1 AND category IS NOT NULL 
       GROUP BY category 
       ORDER BY count DESC 
       LIMIT 5`,
      [req.user.id]
    );

    res.json({
      ...stats.rows[0],
      category_breakdown: categoryStats.rows
    });
  } catch (error) {
    console.error('Get stats error:', error);
    res.status(500).json({ error: 'Server error fetching stats' });
  }
};

module.exports = {
  getAllNotes,
  getNoteById,
  createNote,
  updateNote,
  deleteNote,
  getCategories,
  getTags,
  getStats
};
