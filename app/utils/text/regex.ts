/**
 * Check if the string parses as single digit
 *
 * @param str String to test
 * @returns Result of the test
 */
export function isDigit(str: string) {
  return RegExp(/^\d$/g).test(str)
}

/**
 * Check if the string parses as an int
 *
 * @param str String to test
 * @returns Result of the test
 */
export function isInt(str: string) {
  return RegExp(/^[0-9]*$/g).test(str)
}

/**
 * Check if the string parses as a signed int (negative or positive)
 *
 * @param str String to test
 * @returns Result of the test
 */
export function isSignedInt(str: string) {
  return RegExp(/^[-+]?[0-9]+$/g).test(str)
}

export function isUuid(str: string) {
  return /^[\da-f]{8}-[\da-f]{4}-[1-8][\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/i.test(str)
}
