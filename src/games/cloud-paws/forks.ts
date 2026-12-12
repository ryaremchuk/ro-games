import type { ArtKey } from './art'
import type { Adventure } from './course'

export const forks = {
  sky: {
    icon: 'mill',
    label: 'Летіти вгору',
    question: 'Летіти вгору чи бігти далі?',
    outbound: 'wind',
    inbound: 'rocket',
    departureSeconds: 2.65,
  },
  cave: {
    icon: 'pipeIcon',
    label: 'Спуститися в шахту',
    question: 'Спуститися в шахту чи бігти далі?',
    outbound: 'pipe',
    inbound: 'drill',
    departureSeconds: 2.9,
  },
  jelly: {
    icon: 'jellyfish',
    label: 'Поплисти до саду медуз',
    question: 'Поплисти до саду медуз чи далі до міста?',
    outbound: 'currentUp',
    inbound: 'currentDown',
    departureSeconds: 2.45,
  },
  wreck: {
    icon: 'ship',
    label: 'Пірнути до затонулого корабля',
    question: 'Пірнути до затонулого корабля чи далі до міста?',
    outbound: 'currentDown',
    inbound: 'currentUp',
    departureSeconds: 2.65,
  },
} as const satisfies Record<
  Adventure['kind'],
  {
    icon: ArtKey
    label: string
    question: string
    outbound: string
    inbound: string
    departureSeconds: number
  }
>

type Fork = (typeof forks)[keyof typeof forks]
export type ForkJourney = Fork['outbound' | 'inbound']
