
const guestsInput = document.getElementById('guests');
const minusButton = document.getElementById('guests-minus');
const plusButton = document.getElementById('guests-plus');

const minGuests = Number(guestsInput.min);
const maxGuests = Number(guestsInput.max);

function changeGuests(amount) {
  let guests = Number(guestsInput.value) + amount;
  if (guests < minGuests) {
    guests = minGuests;
  }
  if (guests > maxGuests) {
    guests = maxGuests;
  }
  guestsInput.value = guests;
}

minusButton.addEventListener('click', () => changeGuests(-1));
plusButton.addEventListener('click', () => changeGuests(1));
