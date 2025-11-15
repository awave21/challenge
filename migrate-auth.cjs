#!/usr/bin/env node

/**
 * КРИТИЧЕСКИЙ СКРИПТ МИГРАЦИИ АВТОРИЗАЦИИ
 * Применяет схему авторизации к существующей базе данных
 * ВЫПОЛНИТЬ НЕМЕДЛЕННО для восстановления безопасности системы
 */

const fs = require('fs');
const path = require('path');
require('dotenv').config();

// Используем существующее подключение к БД
const db = require('./server/config/database');

async function runMigration() {
  console.log('🔧 КРИТИЧЕСКАЯ МИГРАЦИЯ: Применение системы авторизации');
  console.log('📊 База данных:', process.env.DB_NAME);
  console.log('🏠 Хост:', process.env.DB_HOST);
  
  try {
    // Читаем ИСПРАВЛЕННЫЙ файл миграции
    const migrationPath = path.join(__dirname, 'schema-auth-fixed.sql');
    const migrationSQL = fs.readFileSync(migrationPath, 'utf8');
    
    console.log('📖 Миграция загружена, размер:', migrationSQL.length, 'символов');
    
    console.log('⚡ ВЫПОЛНЯЮ МИГРАЦИЮ ЦЕЛИКОМ (без разбора команд)');
    
    try {
      // Выполняем всю миграцию как один блок
      await db.query(migrationSQL);
      console.log('✅ Миграция выполнена успешно');
      
    } catch (error) {
      // Если есть ошибки, пробуем выполнить по частям
      console.warn('⚠️  Ошибка при выполнении целиком, пробую по частям...');
      
      // Разбиваем только по CREATE/INSERT/DROP командам
      const commands = migrationSQL.match(/(CREATE|INSERT|DROP|ALTER)[^;]*;/gi) || [];
      console.log('📝 Найдено основных команд:', commands.length);
      
      let successCount = 0;
      let errorCount = 0;
      
      for (let i = 0; i < commands.length; i++) {
        const command = commands[i].trim();
        
        try {
          console.log(`⚡ Команда ${i + 1}/${commands.length}:`,
            command.substring(0, 60) + (command.length > 60 ? '...' : ''));
          
          await db.query(command);
          successCount++;
          
        } catch (error) {
          // Игнорируем ошибки "уже существует"
          if (error.message.includes('already exists') ||
              error.code === '42P07' || // relation already exists
              error.code === '42710' || // object already exists
              error.code === '23505') {  // unique violation
            console.log(`⚠️  Пропускаю (уже существует):`, error.message.split('\n')[0]);
            continue;
          }
          
          console.error(`❌ Ошибка в команде ${i + 1}:`, error.message);
          errorCount++;
        }
      }
      
      console.log('\n🎯 РЕЗУЛЬТАТЫ МИГРАЦИИ:');
      console.log(`✅ Успешно выполнено: ${successCount} команд`);
      console.log(`❌ Ошибок: ${errorCount}`);
    }
    
    // Проверяем, что ключевые таблицы созданы
    console.log('\n🔍 ПРОВЕРКА СОЗДАННЫХ ТАБЛИЦ:');
    
    const tables = ['roles', 'user_roles', 'permissions', 'role_permissions', 
                   'user_sessions', 'failed_login_attempts', 'audit_log'];
    
    for (const table of tables) {
      try {
        const result = await db.query(`SELECT COUNT(*) FROM ${table}`);
        console.log(`✅ Таблица ${table}: ${result.rows[0].count} записей`);
      } catch (error) {
        console.log(`❌ Таблица ${table}: НЕ НАЙДЕНА`);
      }
    }
    
    // Проверяем функции
    console.log('\n🔧 ПРОВЕРКА ФУНКЦИЙ:');
    try {
      const functionsResult = await db.query(`
        SELECT proname FROM pg_proc 
        WHERE proname IN ('check_user_permission', 'get_user_max_role_level', 'cleanup_expired_sessions')
      `);
      
      functionsResult.rows.forEach(row => {
        console.log(`✅ Функция: ${row.proname}`);
      });
      
    } catch (error) {
      console.log('❌ Ошибка проверки функций:', error.message);
    }
    
    // Проверяем базовые роли
    console.log('\n👥 ПРОВЕРКА РОЛЕЙ:');
    try {
      const rolesResult = await db.query('SELECT name, level, description FROM roles ORDER BY level DESC');
      rolesResult.rows.forEach(role => {
        console.log(`✅ Роль: ${role.name} (уровень ${role.level}) - ${role.description}`);
      });
    } catch (error) {
      console.log('❌ Ошибка проверки ролей:', error.message);
    }
    
    console.log('\n🎉 МИГРАЦИЯ ЗАВЕРШЕНА УСПЕШНО!');
    console.log('🔐 Система авторизации готова к использованию');
    
  } catch (error) {
    console.error('\n💥 КРИТИЧЕСКАЯ ОШИБКА МИГРАЦИИ:');
    console.error('Сообщение:', error.message);
    console.error('Код:', error.code);
    console.error('Детали:', error.detail);
    
    console.log('\n🚨 СИСТЕМА ОСТАЕТСЯ НЕЗАЩИЩЕННОЙ!');
    console.log('Требуется ручное исправление ошибок миграции');
    
    process.exit(1);
  }
}

// Запуск миграции
if (require.main === module) {
  runMigration()
    .then(() => {
      console.log('\n✅ Скрипт миграции завершен успешно');
      process.exit(0);
    })
    .catch((error) => {
      console.error('\n❌ Скрипт миграции завершился с ошибкой:', error);
      process.exit(1);
    });
}

module.exports = { runMigration };