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
  owl: {
    icon: 'owlSign',
    label: 'Піднятися на горище сови',
    question: 'На горище сови чи до комори мишей?',
    outbound: 'curtainUp',
    inbound: 'curtainDown',
    departureSeconds: 2.4,
    mainIcon: 'miceSign',
    mainLabel: 'До комори мишей',
  },
  swallow: {
    icon: 'swallowSign',
    label: 'На балкон ластівки',
    question: 'На балкон ластівки чи в підсцення до їжака?',
    outbound: 'curtainUp',
    inbound: 'curtainDown',
    departureSeconds: 2.4,
    mainIcon: 'hedgehogSign',
    mainLabel: 'У підсцення до їжака',
  },
  goats: {
    icon: 'goatEntrance',
    label: 'На хребет гірських кіз',
    question: 'На хребет до кіз чи в ущелину песця?',
    outbound: 'slopeUp',
    inbound: 'slopeDown',
    departureSeconds: 2.5,
    mainIcon: 'foxEntrance',
    mainLabel: 'В ущелину песця',
  },
  bells: {
    icon: 'marmotEntrance',
    label: 'До ринви дзвіночків',
    question: 'До ринви дзвіночків чи теплою стежкою під льодом?',
    outbound: 'slopeUp',
    inbound: 'slopeDown',
    departureSeconds: 2.5,
    mainIcon: 'otterEntrance',
    mainLabel: 'Теплою стежкою під льодом',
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
    /** The second tile, when the main path is itself a branch. */
    mainIcon?: ArtKey
    mainLabel?: string
  }
>

type Fork = (typeof forks)[keyof typeof forks]
export type ForkJourney = Fork['outbound' | 'inbound']
