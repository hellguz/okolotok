import type { EnvironmentSettings } from '../environment/environment'

type Causes = Pick<EnvironmentSettings, 'spells' | 'temperature' | 'precipitation' | 'wind' | 'windDirection' | 'days' | 'cloudCover' | 'cloudDensity'>

/** Date, hour and weather to jump to. Only causes: snow, ice, puddles and the rest follow from them. What is not named is the usual of date and weather */
export type WeatherScene = Pick<EnvironmentSettings, 'month' | 'day' | 'hour' | 'weather'> & Partial<Causes>
