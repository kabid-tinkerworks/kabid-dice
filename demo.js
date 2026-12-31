// The buttons of index.html: each throws its own roll and writes down what came up.
const said = document.getElementById('said');
for (const button of document.querySelectorAll('[data-roll]')) {
  button.addEventListener('click', async () => {
    const result = await KabidDice.roll(button.dataset.roll, { announce: false });
    said.textContent = result.text;
  });
}
document.getElementById('voice').addEventListener('change', event => {
  KabidDice.configure({ narrate: event.target.checked ? 'roll' : 'off' });
});
document.getElementById('solid').addEventListener('change', event => {
  KabidDice.configure({ colorBlind: event.target.checked });
});
