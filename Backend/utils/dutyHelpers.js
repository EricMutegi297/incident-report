const { startOfWeek } = require('date-fns');
const { utcToZonedTime, zonedTimeToUtc } = require('date-fns-tz');

function getWeekStart(date = new Date()) {
  const zoned = utcToZonedTime(date, 'Africa/Nairobi');
  const weekStart = startOfWeek(zoned, { weekStartsOn: 0 }); // Sunday
  weekStart.setHours(21, 0, 0, 0); // 9 PM
  return zonedTimeToUtc(weekStart, 'Africa/Nairobi');
}

function getDayName(date = new Date()) {
  return date.toLocaleDateString('en-US', {
    weekday: 'long',
    timeZone: 'Africa/Nairobi',
  });
}

module.exports = { getWeekStart, getDayName };
