const pool = require('../config/database');

async function fixRichContent() {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    console.log('Fixing rich_content column type...');
    
    // Check if column exists and its current type
    const columnInfo = await client.query(`
      SELECT data_type 
      FROM information_schema.columns 
      WHERE table_name = 'notes' AND column_name = 'rich_content'
    `);
    
    if (columnInfo.rows.length > 0 && columnInfo.rows[0].data_type === 'jsonb') {
      console.log('Converting rich_content from JSONB to TEXT...');
      // Convert JSONB to TEXT
      await client.query(`
        ALTER TABLE notes 
        ALTER COLUMN rich_content TYPE TEXT 
        USING rich_content::text
      `);
      console.log('Successfully converted rich_content to TEXT');
    } else if (columnInfo.rows.length === 0) {
      console.log('rich_content column does not exist, adding as TEXT...');
      await client.query('ALTER TABLE notes ADD COLUMN rich_content TEXT');
    } else {
      console.log('rich_content is already TEXT, no changes needed');
    }
    
    await client.query('COMMIT');
    console.log('Migration completed successfully!');
    process.exit(0);
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Migration failed:', error);
    process.exit(1);
  } finally {
    client.release();
  }
}

fixRichContent();

