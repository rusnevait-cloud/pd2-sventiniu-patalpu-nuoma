// Rezervacijos kalendorius
const dateInput = document.getElementById('date');
const calendar = document.getElementById('booking-calendar');

const MONTHS = ['Sausis', 'Vasaris', 'Kovas', 'Balandis', 'Gegužė', 'Birželis',
  'Liepa', 'Rugpjūtis', 'Rugsėjis', 'Spalis', 'Lapkritis', 'Gruodis'];
const WEEKDAYS = ['Pr', 'An', 'Tr', 'Kt', 'Pn', 'Št', 'Sk'];

const busyDates = JSON.parse(dateInput.dataset.busy);
const today = new Date().toISOString().slice(0, 10);


dateInput.type = 'hidden';
calendar.hidden = false;
if (busyDates.includes(dateInput.value)) {
  dateInput.value = '';
}


const startDate = dateInput.value || today;
let year = Number(startDate.slice(0, 4));
let month = Number(startDate.slice(5, 7)) - 1; 


function formatDate(y, m, d) {
  return y + '-' + String(m + 1).padStart(2, '0') + '-' + String(d).padStart(2, '0');
}

function drawCalendar() {
  let html = '';

  
  const isCurrentMonth = formatDate(year, month, 1) <= today.slice(0, 8) + '01';
  html += '<div class="cal-head">';
  html += '<button type="button" class="cal-nav" id="cal-prev" aria-label="Ankstesnis mėnuo"' + (isCurrentMonth ? ' disabled' : '') + '>‹</button>';
  html += '<div class="cal-title">' + year + ' m. ' + MONTHS[month] + '</div>';
  html += '<button type="button" class="cal-nav" id="cal-next" aria-label="Kitas mėnuo">›</button>';
  html += '</div>';

  
  html += '<div class="cal-grid">';
  for (const weekday of WEEKDAYS) {
    html += '<div class="cal-weekday">' + weekday + '</div>';
  }

  
  const firstWeekday = (new Date(year, month, 1).getDay() + 6) % 7;
  for (let i = 0; i < firstWeekday; i++) {
    html += '<div></div>';
  }

 
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  for (let day = 1; day <= daysInMonth; day++) {
    const date = formatDate(year, month, day);
    let className = 'cal-day';
    let disabled = '';
    let label = date;

    if (date < today) {
      className += ' is-past';
      disabled = ' disabled';
    } else if (busyDates.includes(date)) {
      className += ' is-busy';
      disabled = ' disabled';
      label = date + ' – užimta';
    }
    if (date === today) {
      className += ' is-today';
    }
    if (date === dateInput.value) {
      className += ' is-selected';
    }

    html += '<button type="button" class="' + className + '" data-date="' + date + '" aria-label="' + label + '"' + disabled + '>' + day + '</button>';
  }
  html += '</div>';

 
  html += '<div class="cal-legend">';
  html += '<span class="cal-key cal-key-free">Laisva</span>';
  html += '<span class="cal-key cal-key-busy">Užimta</span>';
  html += '<span class="cal-key cal-key-selected">Pasirinkta</span>';
  html += '</div>';
  if (dateInput.value) {
    html += '<p class="cal-picked">Pasirinkta data: ' + dateInput.value + '</p>';
  } else {
    html += '<p class="cal-picked">Pasirinkite datą kalendoriuje.</p>';
  }

  calendar.innerHTML = html;

  
  document.getElementById('cal-prev').addEventListener('click', () => {
    month--;
    if (month < 0) {
      month = 11;
      year--;
    }
    drawCalendar();
  });
  document.getElementById('cal-next').addEventListener('click', () => {
    month++;
    if (month > 11) {
      month = 0;
      year++;
    }
    drawCalendar();
  });
  calendar.querySelectorAll('.cal-day').forEach((button) => {
    button.addEventListener('click', () => {
      dateInput.value = button.dataset.date;
      drawCalendar();
    });
  });
}


dateInput.form.addEventListener('submit', (event) => {
  if (!dateInput.value) {
    event.preventDefault();
    calendar.scrollIntoView();
  }
});

drawCalendar();
