const { Client } = require('pg');

// Конфигурация подключения к БД
const dbConfig = {
  user: 'postgres',
  host: 'localhost',
  database: 'challengearsenbot',
  password: 'secure_postgres_password_2024',
  port: 5432,
};

async function testRoleAssignment() {
  const client = new Client(dbConfig);
  
  try {
    await client.connect();
    console.log('✅ Подключение к БД установлено');
    
    // 1. Проверяем текущие роли
    console.log('\n📋 Текущие роли пользователей:');
    const currentRoles = await client.query(`
      SELECT u.id, u.telegram_id, u.username, u.first_name, 
             r.name as role_name, r.level, ur.is_active
      FROM users u 
      LEFT JOIN user_roles ur ON u.id = ur.user_id AND ur.is_active = true
      LEFT JOIN roles r ON ur.role_id = r.id
      ORDER BY u.id, r.level DESC
    `);
    
    currentRoles.rows.forEach(row => {
      console.log(`  ${row.first_name} (@${row.username}): ${row.role_name || 'нет ролей'} (level: ${row.level || 'N/A'})`);
    });
    
    // 2. Найдем owner и обычного пользователя
    const ownerResult = await client.query(`
      SELECT u.id, u.telegram_id, u.username, u.first_name
      FROM users u 
      JOIN user_roles ur ON u.id = ur.user_id AND ur.is_active = true
      JOIN roles r ON ur.role_id = r.id
      WHERE r.name = 'owner'
      LIMIT 1
    `);
    
    const regularUserResult = await client.query(`
      SELECT u.id, u.telegram_id, u.username, u.first_name
      FROM users u 
      WHERE u.id NOT IN (
        SELECT ur.user_id FROM user_roles ur 
        JOIN roles r ON ur.role_id = r.id 
        WHERE r.name IN ('owner', 'admin') AND ur.is_active = true
      )
      LIMIT 1
    `);
    
    if (ownerResult.rows.length === 0) {
      console.error('❌ Owner не найден в системе');
      return;
    }
    
    if (regularUserResult.rows.length === 0) {
      console.error('❌ Обычный пользователь не найден');
      return;
    }
    
    const owner = ownerResult.rows[0];
    const regularUser = regularUserResult.rows[0];
    
    console.log(`\n👑 Owner: ${owner.first_name} (@${owner.username}, ID: ${owner.id})`);
    console.log(`👤 Обычный пользователь: ${regularUser.first_name} (@${regularUser.username}, ID: ${regularUser.id})`);
    
    // 3. Проверим функцию checkRoleAssignmentPermission (симуляция)
    console.log('\n🔍 Проверка прав назначения роли admin...');
    
    // Получаем роли owner'а
    const ownerRoles = await client.query(`
      SELECT r.name, r.level
      FROM user_roles ur
      JOIN roles r ON ur.role_id = r.id
      WHERE ur.user_id = $1 AND ur.is_active = true
        AND (ur.expires_at IS NULL OR ur.expires_at > NOW())
    `, [owner.id]);
    
    const ownerRoleNames = ownerRoles.rows.map(r => r.name);
    console.log(`  Owner роли: [${ownerRoleNames.join(', ')}]`);
    
    // Проверяем права (симуляция логики из checkRoleAssignmentPermission)
    const ownerTelegramId = process.env.OWNER_TELEGRAM_ID;
    const isOwnerByEnv = ownerTelegramId && owner.telegram_id === ownerTelegramId;
    const isOwnerByRole = ownerRoleNames.includes('owner');
    
    console.log(`  Owner по переменной окружения: ${isOwnerByEnv ? 'ДА' : 'НЕТ'}`);
    console.log(`  Owner по роли в БД: ${isOwnerByRole ? 'ДА' : 'НЕТ'}`);
    
    const canAssignAdmin = isOwnerByEnv || isOwnerByRole;
    console.log(`  Может назначить admin: ${canAssignAdmin ? '✅ ДА' : '❌ НЕТ'}`);
    
    if (!canAssignAdmin) {
      console.error('❌ Owner не может назначить роль admin. Проверьте переменную OWNER_TELEGRAM_ID');
      console.log(`   Ожидается: ${ownerTelegramId || 'НЕ УСТАНОВЛЕНА'}`);
      console.log(`   Фактически: ${owner.telegram_id}`);
      return;
    }
    
    // 4. Попробуем назначить роль admin (симуляция)
    console.log(`\n🎯 Назначение роли admin пользователю ${regularUser.first_name}...`);
    
    // Получаем ID роли admin
    const adminRoleResult = await client.query('SELECT id FROM roles WHERE name = $1', ['admin']);
    if (adminRoleResult.rows.length === 0) {
      console.error('❌ Роль admin не найдена в системе');
      return;
    }
    
    const adminRoleId = adminRoleResult.rows[0].id;
    
    // Проверяем, нет ли уже такой роли у пользователя
    const existingAdminRole = await client.query(`
      SELECT id FROM user_roles 
      WHERE user_id = $1 AND role_id = $2 AND is_active = true
    `, [regularUser.id, adminRoleId]);
    
    if (existingAdminRole.rows.length > 0) {
      console.log('⚠️  Пользователь уже имеет роль admin');
    } else {
      // Назначаем роль
      const assignResult = await client.query(`
        INSERT INTO user_roles (user_id, role_id, assigned_by, assigned_at, is_active)
        VALUES ($1, $2, $3, NOW(), true)
        ON CONFLICT (user_id, role_id) 
        DO UPDATE SET 
          assigned_by = $3,
          assigned_at = NOW(),
          is_active = true
        RETURNING *
      `, [regularUser.id, adminRoleId, owner.id]);
      
      console.log('✅ Роль admin успешно назначена!');
      console.log(`   Назначение ID: ${assignResult.rows[0].id}`);
      console.log(`   Назначено: ${assignResult.rows[0].assigned_at}`);
    }
    
    // 5. Проверяем финальное состояние
    console.log('\n📋 Финальные роли пользователей:');
    const finalRoles = await client.query(`
      SELECT u.id, u.telegram_id, u.username, u.first_name, 
             r.name as role_name, r.level, ur.is_active, ur.assigned_at
      FROM users u 
      LEFT JOIN user_roles ur ON u.id = ur.user_id AND ur.is_active = true
      LEFT JOIN roles r ON ur.role_id = r.id
      ORDER BY u.id, r.level DESC
    `);
    
    finalRoles.rows.forEach(row => {
      const assignedDate = row.assigned_at ? new Date(row.assigned_at).toLocaleString('ru-RU') : '';
      console.log(`  ${row.first_name} (@${row.username}): ${row.role_name || 'нет ролей'} (level: ${row.level || 'N/A'}) ${assignedDate}`);
    });
    
    console.log('\n✅ Тест завершен успешно!');
    
  } catch (error) {
    console.error('❌ Ошибка при тестировании:', error.message);
    console.error('Детали:', error);
  } finally {
    await client.end();
  }
}

// Запуск теста
testRoleAssignment().catch(console.error);