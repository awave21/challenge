const { processHashtags, extractHashtags } = require('../routes/telegram');

// Mock database client
const mockClient = {
  query: jest.fn()
};

describe('Telegram Points System', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('extractHashtags', () => {
    test('должен извлекать хештеги из текста', () => {
      const text = 'Привет! #challenge1 и #challenge2 готовы!';
      const hashtags = extractHashtags(text);
      expect(hashtags).toEqual(['#challenge1', '#challenge2']);
    });

    test('должен приводить хештеги к нижнему регистру', () => {
      const text = '#Challenge1 #CHALLENGE2 #challenge3';
      const hashtags = extractHashtags(text);
      expect(hashtags).toEqual(['#challenge1', '#challenge2', '#challenge3']);
    });

    test('должен фильтровать слишком короткие хештеги', () => {
      const text = '#a #ab #abc #valid';
      const hashtags = extractHashtags(text);
      expect(hashtags).toEqual(['#abc', '#valid']);
    });

    test('должен ограничивать количество хештегов', () => {
      const text = '#tag1 #tag2 #tag3 #tag4 #tag5 #tag6 #tag7 #tag8 #tag9 #tag10 #tag11 #tag12';
      const hashtags = extractHashtags(text);
      expect(hashtags).toHaveLength(10);
    });

    test('должен обрабатывать очень длинный текст', () => {
      const longText = 'a'.repeat(5000) + ' #valid';
      const hashtags = extractHashtags(longText);
      expect(hashtags).toEqual(['#valid']);
    });

    test('должен возвращать пустой массив если хештегов нет', () => {
      const text = 'Обычное сообщение без хештегов';
      const hashtags = extractHashtags(text);
      expect(hashtags).toEqual([]);
    });

    test('должен обрабатывать дублирующиеся хештеги', () => {
      const text = '#challenge1 #challenge1 #challenge2 #challenge1';
      const hashtags = extractHashtags(text);
      expect(hashtags).toEqual(['#challenge1', '#challenge1', '#challenge2', '#challenge1']);
    });
  });

  describe('processHashtags', () => {
    const mockUser = { id: 1, is_blocked: false };
    const mockChallenge = { id: 1, points: 10 };

    test('должен удалять дубликаты хештегов из одного сообщения', async () => {
      // Настраиваем моки
      mockClient.query
        .mockResolvedValueOnce({ rows: [mockChallenge] }) // поиск челленджа
        .mockResolvedValueOnce({ rows: [] }) // проверка существующих заявок
        .mockResolvedValueOnce({ rows: [{ id: 1, points_awarded: 10 }] }) // создание заявки
        .mockResolvedValueOnce({ rows: [] }); // обновление баллов пользователя

      const duplicateHashtags = ['#challenge1', '#challenge1', '#challenge1'];
      const result = await processHashtags(mockUser, duplicateHashtags, 'Test message', mockClient);

      // Должна быть создана только одна заявка
      expect(result).toHaveLength(1);
      expect(result[0].points_awarded).toBe(10);
      
      // Проверяем, что поиск челленджа был выполнен только один раз
      expect(mockClient.query).toHaveBeenCalledWith(
        'SELECT id, points FROM challenges WHERE hashtag = $1 AND is_active = true',
        ['#challenge1']
      );
    });

    test('должен обрабатывать разные хештеги отдельно', async () => {
      const mockChallenge1 = { id: 1, points: 10 };
      const mockChallenge2 = { id: 2, points: 15 };

      mockClient.query
        .mockResolvedValueOnce({ rows: [mockChallenge1] }) // поиск первого челленджа
        .mockResolvedValueOnce({ rows: [] }) // проверка существующих заявок для первого
        .mockResolvedValueOnce({ rows: [{ id: 1, points_awarded: 10 }] }) // создание первой заявки
        .mockResolvedValueOnce({ rows: [] }) // обновление баллов
        .mockResolvedValueOnce({ rows: [mockChallenge2] }) // поиск второго челленджа
        .mockResolvedValueOnce({ rows: [] }) // проверка существующих заявок для второго
        .mockResolvedValueOnce({ rows: [{ id: 2, points_awarded: 15 }] }) // создание второй заявки
        .mockResolvedValueOnce({ rows: [] }); // обновление баллов

      const hashtags = ['#challenge1', '#challenge2'];
      const result = await processHashtags(mockUser, hashtags, 'Test message', mockClient);

      expect(result).toHaveLength(2);
      expect(result[0].points_awarded).toBe(10);
      expect(result[1].points_awarded).toBe(15);
    });

    test('должен пропускать неактивные челленджи', async () => {
      mockClient.query
        .mockResolvedValueOnce({ rows: [] }); // нет активного челленджа

      const hashtags = ['#nonexistent'];
      const result = await processHashtags(mockUser, hashtags, 'Test message', mockClient);

      expect(result).toHaveLength(0);
    });

    test('должен пропускать уже отправленные заявки', async () => {
      mockClient.query
        .mockResolvedValueOnce({ rows: [mockChallenge] }) // поиск челленджа
        .mockResolvedValueOnce({ rows: [{ id: 1 }] }); // уже есть заявка

      const hashtags = ['#challenge1'];
      const result = await processHashtags(mockUser, hashtags, 'Test message', mockClient);

      expect(result).toHaveLength(0);
    });

    test('должен возвращать пустой массив для пустых хештегов', async () => {
      const result = await processHashtags(mockUser, [], 'Test message', mockClient);
      expect(result).toHaveLength(0);
    });

    test('должен возвращать пустой массив для null хештегов', async () => {
      const result = await processHashtags(mockUser, null, 'Test message', mockClient);
      expect(result).toHaveLength(0);
    });

    test('должен валидировать входные параметры', async () => {
      // Невалидный пользователь
      let result = await processHashtags(null, ['#valid'], 'Test message', mockClient);
      expect(result).toHaveLength(0);

      result = await processHashtags({}, ['#valid'], 'Test message', mockClient);
      expect(result).toHaveLength(0);

      // Невалидное сообщение
      result = await processHashtags(mockUser, ['#valid'], null, mockClient);
      expect(result).toHaveLength(0);

      result = await processHashtags(mockUser, ['#valid'], 123, mockClient);
      expect(result).toHaveLength(0);
    });

    test('должен фильтровать невалидные хештеги', async () => {
      const invalidHashtags = [
        '#a',        // слишком короткий
        '#ab',       // слишком короткий
        'nothashtag', // без #
        '#with space', // с пробелом
        '#' + 'a'.repeat(52), // слишком длинный
        123,         // не строка
        null,        // null
        undefined    // undefined
      ];

      const result = await processHashtags(mockUser, invalidHashtags, 'Test message', mockClient);
      expect(result).toHaveLength(0);
    });
  });

  describe('Интеграционный тест: полный цикл обработки', () => {
    test('должен корректно обрабатывать сообщение с дублирующимися хештегами', async () => {
      const messageText = '#challenge1 Выполнил задание! #challenge1 #challenge2 #challenge1';
      const hashtags = extractHashtags(messageText);
      
      // Проверяем, что извлечены все хештеги (включая дубликаты)
      expect(hashtags).toEqual(['#challenge1', '#challenge1', '#challenge2', '#challenge1']);

      // Настраиваем моки для processHashtags
      const mockChallenge1 = { id: 1, points: 10 };
      const mockChallenge2 = { id: 2, points: 15 };

      mockClient.query
        .mockResolvedValueOnce({ rows: [mockChallenge1] }) // поиск challenge1
        .mockResolvedValueOnce({ rows: [] }) // нет существующих заявок
        .mockResolvedValueOnce({ rows: [{ id: 1, points_awarded: 10 }] }) // создание заявки
        .mockResolvedValueOnce({ rows: [] }) // обновление баллов
        .mockResolvedValueOnce({ rows: [mockChallenge2] }) // поиск challenge2
        .mockResolvedValueOnce({ rows: [] }) // нет существующих заявок
        .mockResolvedValueOnce({ rows: [{ id: 2, points_awarded: 15 }] }) // создание заявки
        .mockResolvedValueOnce({ rows: [] }); // обновление баллов

      const mockUser = { id: 1, is_blocked: false };
      const result = await processHashtags(mockUser, hashtags, messageText, mockClient);

      // Должно быть создано только 2 заявки (дубликаты удалены)
      expect(result).toHaveLength(2);
      expect(result[0].hashtag).toBe('#challenge1');
      expect(result[0].points_awarded).toBe(10);
      expect(result[1].hashtag).toBe('#challenge2');
      expect(result[1].points_awarded).toBe(15);
    });
  });
});