const pool = require('../config/database');

async function migrateSafe() {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    console.log('Running safe database migrations (adding missing columns)...');
    
    // Check and add columns to notes table
    const notesColumns = await client.query(`
      SELECT column_name 
      FROM information_schema.columns 
      WHERE table_name = 'notes'
    `);
    
    const existingColumns = notesColumns.rows.map(r => r.column_name);
    
    // Add missing columns to notes table
    if (!existingColumns.includes('rich_content')) {
      await client.query('ALTER TABLE notes ADD COLUMN rich_content JSONB');
      console.log('Added rich_content column');
    }
    if (!existingColumns.includes('priority')) {
      await client.query(`ALTER TABLE notes ADD COLUMN priority VARCHAR(20) DEFAULT 'normal' 
        CHECK (priority IN ('low', 'normal', 'high', 'urgent'))`);
      console.log('Added priority column');
    }
    if (!existingColumns.includes('status')) {
      await client.query(`ALTER TABLE notes ADD COLUMN status VARCHAR(20) DEFAULT 'active' 
        CHECK (status IN ('active', 'completed', 'on-hold'))`);
      console.log('Added status column');
    }
    if (!existingColumns.includes('color')) {
      await client.query("ALTER TABLE notes ADD COLUMN color VARCHAR(7) DEFAULT '#ffffff'");
      console.log('Added color column');
    }
    if (!existingColumns.includes('due_date')) {
      await client.query('ALTER TABLE notes ADD COLUMN due_date TIMESTAMP');
      console.log('Added due_date column');
    }
    if (!existingColumns.includes('is_pinned')) {
      await client.query('ALTER TABLE notes ADD COLUMN is_pinned BOOLEAN DEFAULT FALSE');
      console.log('Added is_pinned column');
    }
    if (!existingColumns.includes('word_count')) {
      await client.query('ALTER TABLE notes ADD COLUMN word_count INTEGER DEFAULT 0');
      console.log('Added word_count column');
    }
    
    // Create tags table if it doesn't exist
    await client.query(`
      CREATE TABLE IF NOT EXISTS tags (
        id SERIAL PRIMARY KEY,
        user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        name VARCHAR(50) NOT NULL,
        color VARCHAR(7) DEFAULT '#667eea',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        UNIQUE(user_id, name)
      )
    `);
    
    // Create note_tags junction table if it doesn't exist
    await client.query(`
      CREATE TABLE IF NOT EXISTS note_tags (
        note_id INTEGER NOT NULL REFERENCES notes(id) ON DELETE CASCADE,
        tag_id INTEGER NOT NULL REFERENCES tags(id) ON DELETE CASCADE,
        PRIMARY KEY (note_id, tag_id)
      )
    `);
    
    // Create indexes if they don't exist
    await client.query('CREATE INDEX IF NOT EXISTS idx_notes_priority ON notes(priority)');
    await client.query('CREATE INDEX IF NOT EXISTS idx_notes_status ON notes(status)');
    await client.query('CREATE INDEX IF NOT EXISTS idx_notes_due_date ON notes(due_date)');
    await client.query('CREATE INDEX IF NOT EXISTS idx_notes_is_pinned ON notes(is_pinned)');
    await client.query('CREATE INDEX IF NOT EXISTS idx_tags_user_id ON tags(user_id)');
    await client.query('CREATE INDEX IF NOT EXISTS idx_note_tags_note_id ON note_tags(note_id)');
    await client.query('CREATE INDEX IF NOT EXISTS idx_note_tags_tag_id ON note_tags(tag_id)');
    
    await client.query('COMMIT');
    console.log('Safe migrations completed successfully!');
    process.exit(0);
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Migration failed:', error);
    process.exit(1);
  } finally {
    client.release();
  }
}

migrateSafe();

