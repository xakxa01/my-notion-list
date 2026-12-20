export type RequestEpoch = {
  advance: () => number
  current: () => number
  isCurrent: (epoch: number) => boolean
}

export function createRequestEpoch(): RequestEpoch {
  let value = 0

  return {
    advance: () => {
      value += 1
      return value
    },
    current: () => value,
    isCurrent: (epoch) => epoch === value,
  }
}
