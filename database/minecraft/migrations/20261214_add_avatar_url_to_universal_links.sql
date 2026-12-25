-- The web bridge reads avatar_url for links. Older CrystalCore tables omit it.
SET @avatar_column_sql = (
  SELECT IF(
    EXISTS(
      SELECT 1 FROM information_schema.COLUMNS
      WHERE TABLE_SCHEMA = DATABASE()
        AND TABLE_NAME = 'universal_links'
        AND COLUMN_NAME = 'avatar_url'
    ),
    'SELECT 1',
    'ALTER TABLE universal_links ADD COLUMN avatar_url VARCHAR(512) NULL AFTER player_name'
  )
);
PREPARE avatar_column_stmt FROM @avatar_column_sql;
EXECUTE avatar_column_stmt;
DEALLOCATE PREPARE avatar_column_stmt;
