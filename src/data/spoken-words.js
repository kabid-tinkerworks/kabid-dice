// What the voice says for the signs of the notation. Each entry is the name of a recorded clip.

// Silence after a comma and after a full stop, in seconds.
export const PAUSES = { ',': 0.13, '.': 0.42 };

export const OPERATION_WORDS = {
  '+': 'plus',
  '-': 'minus',
  '*': 'times',
  '/': 'divided by',
  '%': 'modulo',
  '**': 'to the power of'
};

export const COMPARISON_WORDS = {
  '>': 'is more than',
  '<': 'is less than',
  '>=': 'is at least',
  '<=': 'is at most',
  '=': 'is',
  '!=': 'is not'
};

export const ROUNDING_WORDS = { floor: 'rounded down', ceil: 'rounded up', round: 'rounded' };
