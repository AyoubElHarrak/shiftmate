import React from 'react'
import { View, StyleSheet, Dimensions } from 'react-native'
import { BarChart, XAxis, Grid } from 'react-native-svg-charts'
import { Text as SVGText } from 'react-native-svg'

export default function BarChartCustom({ data, labels, color = '#3B82F6', labelColor = '#6B7280' }) {
  const CUT_OFF = 1
  const barData = data.map((value, index) => ({
    value,
    svg: {
      fill: color
    },
    key: `bar-${index}`
  }))

  const Labels = ({ x, y, bandwidth, data }) => (
    data.map((value, index) => (
      <SVGText
        key={`label-${index}`}
        x={x(index) + bandwidth / 2}
        y={value.value < CUT_OFF ? y(value.value) - 10 : y(value.value) + 15}
        fontSize={12}
        fill={labelColor}
        alignmentBaseline={'middle'}
        textAnchor={'middle'}
      >
        {value.value.toFixed(1)}
      </SVGText>
    ))
  )

  return (
    <View style={styles.chartContainer}>
      <BarChart
        style={{ height: 220 }}
        data={barData}
        yAccessor={({ item }) => item.value}
        spacingInner={0.3}
        svg={{ fill: color }}
        contentInset={{ top: 10, bottom: 10 }}
        gridMin={0}
      >
        <Grid direction={Grid.Direction.HORIZONTAL} />
        <Labels />
      </BarChart>
      <XAxis
        style={{ marginTop: 8 }}
        data={data}
        formatLabel={(value, index) => labels[index]}
        contentInset={{ left: 10, right: 10 }}
        svg={{ fontSize: 12, fill: labelColor }}
      />
    </View>
  )
}

const styles = StyleSheet.create({
  chartContainer: {
    marginVertical: 24,
    paddingHorizontal: 10,
    borderRadius: 8,
    backgroundColor: '#F3F4F6'
  }
})
