export const dec2hex = (dec: string) => {
  return parseInt(dec).toString(16);
};

export const hex2dec = (hex: string) => {
  return parseInt(hex, 16).toString();
};

export const hex2bin = (hex: string) => {
  return parseInt(hex, 16).toString(2).padStart(8, '0');
};

export const reverseBytes = (val: string) => {
  const valueLength = val.toString().length;
  if (valueLength < 6) {
    return reverseBytes('0' + val);
  } else if (valueLength === 6) {
    return val
      .match(/.{1,2}/g)
      .reverse()
      .join('');
  }
};
