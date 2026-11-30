// 日本の祝日判定ユーティリティ (祝日法準拠)

/**
 * 春分の日を計算 (1980〜2099年対応)
 */
function getVernalEquinoxDay(year: number): number {
  if (year <= 1979) return Math.floor(20.8357 + 0.242194 * (year - 1980) - Math.floor((year - 1980) / 4));
  if (year <= 2099) return Math.floor(20.8431 + 0.242194 * (year - 1980) - Math.floor((year - 1980) / 4));
  return 20;
}

/**
 * 秋分の日を計算 (1980〜2099年対応)
 */
function getAutumnalEquinoxDay(year: number): number {
  if (year <= 1979) return Math.floor(23.2588 + 0.242194 * (year - 1980) - Math.floor((year - 1980) / 4));
  if (year <= 2099) return Math.floor(23.2488 + 0.242194 * (year - 1980) - Math.floor((year - 1980) / 4));
  return 23;
}

/**
 * 指定月の第n月曜日の日付を算出
 */
function getNthMonday(year: number, month: number, nth: number): number {
  const firstDay = new Date(year, month - 1, 1).getDay();
  const firstMonday = firstDay <= 1 ? 1 + (1 - firstDay) : 1 + (8 - firstDay);
  return firstMonday + (nth - 1) * 7;
}

/**
 * 年ごとの祝日マップ（YYYY-MM-DD -> 祝日名）をキャッシュ・生成
 */
const holidayCache = new Map<number, Map<string, string>>();

export function getYearHolidays(year: number): Map<string, string> {
  if (holidayCache.has(year)) {
    return holidayCache.get(year)!;
  }

  const holidays = new Map<string, string>();
  const add = (m: number, d: number, name: string) => {
    const key = `${year}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    holidays.set(key, name);
  };

  // 1. 固定祝日
  add(1, 1, '元日');
  add(2, 11, '建国記念の日');
  if (year >= 2020) {
    add(2, 23, '天皇誕生日');
  }
  add(4, 29, '昭和の日');
  add(5, 3, '憲法記念日');
  add(5, 4, 'みどりの日');
  add(5, 5, 'こどもの日');
  add(8, 11, '山の日');
  add(11, 3, '文化の日');
  add(11, 23, '勤労感謝の日');

  // 2. ハッピーマンデー
  add(1, getNthMonday(year, 1, 2), '成人の日');
  add(7, getNthMonday(year, 7, 3), '海の日');
  add(9, getNthMonday(year, 9, 3), '敬老の日');
  add(10, getNthMonday(year, 10, 2), 'スポーツの日');

  // 3. 春分の日・秋分の日
  const springDay = getVernalEquinoxDay(year);
  add(3, springDay, '春分の日');

  const autumnDay = getAutumnalEquinoxDay(year);
  add(9, autumnDay, '秋分の日');

  // 4. 国民の休日判定（敬老の日と秋分の日に挟まれた日など）
  // 9月の敬老の日と秋分の日の間
  const keirouDay = getNthMonday(year, 9, 3);
  if (autumnDay - keirouDay === 2) {
    add(9, keirouDay + 1, '国民の休日');
  }

  // 5. 振替休日判定
  // 祝日が日曜日の場合、翌平日が振替休日になる
  const dates = Array.from(holidays.keys()).sort();
  for (const dateStr of dates) {
    const d = new Date(`${dateStr}T00:00:00`);
    if (d.getDay() === 0) {
      // 日曜日
      let substituteDate = new Date(d);
      while (true) {
        substituteDate.setDate(substituteDate.getDate() + 1);
        const subKey = `${substituteDate.getFullYear()}-${String(substituteDate.getMonth() + 1).padStart(2, '0')}-${String(substituteDate.getDate()).padStart(2, '0')}`;
        if (!holidays.has(subKey)) {
          holidays.set(subKey, '振替休日');
          break;
        }
      }
    }
  }

  holidayCache.set(year, holidays);
  return holidays;
}

/**
 * 指定日付が日本の祝日かどうかを判定
 */
export function getHolidayName(dateStr: string): string | null {
  const parts = dateStr.split('-');
  if (parts.length !== 3) return null;
  const year = parseInt(parts[0], 10);
  const holidays = getYearHolidays(year);
  return holidays.get(dateStr) || null;
}

export function isHoliday(dateStr: string): boolean {
  return getHolidayName(dateStr) !== null;
}
