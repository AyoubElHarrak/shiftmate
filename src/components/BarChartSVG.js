import React from 'react'
import { View, StyleSheet, Dimensions } from 'react-native'
import Svg, { Rect, Text as SvgText } from 'react-native-svg'

const BarChartSVG = ({ data = [], labels = [] }) => {
  const chartHeight = 200
  const chartWidth = Dimensions.get('window').width - 32
  const barWidth = 24
  const spacing = 16
  const paddingTop = 20
  const maxValue = Math.max(...data, 1) // evitar división por 0

  return (
    <View style={styles.container}>
      <Svg width={chartWidth} height={chartHeight}>
        {data.map((value, index) => {
          const barHeight = (value / maxValue) * (chartHeight - paddingTop - 40)
          const x = index * (barWidth + spacing) + spacing
          const y = chartHeight - barHeight - 30

          return (
            <React.Fragment key={index}>
              {/* Valor encima */}
              <SvgText
                x={x + barWidth / 2}
                y={y - 6}
                fontSize="12"
                fill="#374151"
                textAnchor="middle"
              >
                {value.toFixed(1)}
              </SvgText>

              {/* Barra */}
              <Rect
                x={x}
                y={y}
                width={barWidth}
                height={barHeight}
                fill="#3B82F6"
                rx={4}
              />

              {/* Etiqueta del eje X */}
              <SvgText
                x={x + barWidth / 2}
                y={chartHeight - 10}
                fontSize="12"
                fill="#6B7280"
                textAnchor="middle"
              >
                {labels[index] || ''}
              </SvgText>
            </React.Fragment>
          )
        })}
      </Svg>
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    marginVertical: 20,
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    paddingVertical: 12,
    elevation: 2,
    shadowColor: '#000',
    shadowOpacity: 0.08,
    shadowRadius: 4
  }
})

export default BarChartSVG
