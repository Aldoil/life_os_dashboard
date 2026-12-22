import { z } from "zod";

const nullableNumber = z.number().nullable().optional();

export const openMeteoForecastSchema = z.object({
  latitude: z.number(),
  longitude: z.number(),
  timezone: z.string(),
  current: z
    .object({
      time: z.string(),
      temperature_2m: nullableNumber,
      relative_humidity_2m: nullableNumber,
      apparent_temperature: nullableNumber,
      weather_code: z.number().int().nullable().optional(),
      wind_speed_10m: nullableNumber,
      wind_direction_10m: nullableNumber,
      wind_gusts_10m: nullableNumber,
      precipitation: nullableNumber,
    })
    .optional(),
  hourly: z
    .object({
      time: z.array(z.string()),
      temperature_2m: z.array(nullableNumber).optional(),
      precipitation_probability: z.array(nullableNumber).optional(),
      weather_code: z.array(z.number().int().nullable()).optional(),
    })
    .optional(),
  daily: z
    .object({
      time: z.array(z.string()),
      weather_code: z.array(z.number().int().nullable()).optional(),
      temperature_2m_max: z.array(nullableNumber).optional(),
      temperature_2m_min: z.array(nullableNumber).optional(),
      sunrise: z.array(z.string()).optional(),
      sunset: z.array(z.string()).optional(),
      uv_index_max: z.array(nullableNumber).optional(),
    })
    .optional(),
});

export const openMeteoAirQualitySchema = z.object({
  latitude: z.number(),
  longitude: z.number(),
  timezone: z.string(),
  hourly: z
    .object({
      time: z.array(z.string()),
      pm10: z.array(nullableNumber).optional(),
      pm2_5: z.array(nullableNumber).optional(),
      european_aqi: z.array(nullableNumber).optional(),
      us_aqi: z.array(nullableNumber).optional(),
    })
    .optional(),
});

export const openMeteoRoadForecastSchema = z.object({
  latitude: z.number(),
  longitude: z.number(),
  timezone: z.string(),
  hourly: z
    .object({
      time: z.array(z.string()),
      surface_temperature: z.array(nullableNumber).optional(),
      precipitation_type: z.array(nullableNumber).optional(),
      precipitation: z.array(nullableNumber).optional(),
      snowfall: z.array(nullableNumber).optional(),
      wind_gusts_10m: z.array(nullableNumber).optional(),
    })
    .optional(),
});

export type OpenMeteoForecast = z.infer<typeof openMeteoForecastSchema>;
export type OpenMeteoAirQuality = z.infer<typeof openMeteoAirQualitySchema>;
export type OpenMeteoRoadForecast = z.infer<
  typeof openMeteoRoadForecastSchema
>;