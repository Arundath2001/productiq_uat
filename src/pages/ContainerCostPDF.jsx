import { Document, Page, StyleSheet, Text, View } from "@react-pdf/renderer";
import {
  EXPENSE_FIELDS,
  formatUsd,
  formatUsdAlways,
  getColumnTotals,
  getRowTotal,
  toNumber,
} from "../lib/containerCostConfig";

const styles = StyleSheet.create({
  page: {
    padding: 12,
    fontSize: 5.5,
    fontFamily: "Helvetica",
    backgroundColor: "#FFFFFF",
  },
  titleBox: {
    borderWidth: 1,
    borderColor: "#000000",
    paddingVertical: 4,
    textAlign: "center",
    fontSize: 9,
    fontFamily: "Helvetica-Bold",
  },
  row: {
    flexDirection: "row",
  },
  cell: {
    borderRightWidth: 0.7,
    borderBottomWidth: 0.7,
    borderColor: "#000000",
    paddingHorizontal: 2,
    paddingVertical: 2.5,
    justifyContent: "center",
  },
  firstColBorder: {
    borderLeftWidth: 0.7,
  },
  headerText: {
    fontFamily: "Helvetica-Bold",
    textAlign: "center",
    fontSize: 5,
  },
  centerText: {
    textAlign: "center",
  },
  rightText: {
    textAlign: "right",
  },
  yellowBg: {
    backgroundColor: "#FFFF00",
  },
  bold: {
    fontFamily: "Helvetica-Bold",
  },
  grandTotalText: {
    fontFamily: "Helvetica-Bold",
    color: "#DC2626",
    textAlign: "right",
    fontSize: 6,
  },
});

const COL_WIDTHS = {
  sl: "2.2%",
  customerName: "6%",
  loadedFrom: "7%",
  containerNumber: "6%",
  size: "3.8%",
  dgType: "3.6%",
  exit: "3.4%",
  expense: "4.13%", // 15 * 4.13 = 61.95%
  totalUsd: "6.05%",
};

const ContainerCostPDF = ({ sheetData }) => {
  const containers = sheetData?.containers || [];
  const extraCharges = sheetData?.extraCharges || [];
  const title =
    sheetData?.title ||
    `${sheetData?.voyageName ? `${sheetData.voyageName} ` : ""}TOTAL COST for ${containers.length} containers${
      sheetData?.portName ? ` - ${sheetData.portName}` : ""
    }`;

  const { columnTotals, grandTotal } = getColumnTotals(containers, extraCharges);

  return (
    <Document>
      <Page size="A4" orientation="landscape" style={styles.page}>
        <Text style={styles.titleBox}>{title}</Text>

        {/* Header Row 1 */}
        <View style={styles.row}>
          <View style={[styles.cell, styles.firstColBorder, { width: COL_WIDTHS.sl }]}>
            <Text style={styles.headerText}>SL</Text>
          </View>
          <View style={[styles.cell, { width: COL_WIDTHS.customerName }]}>
            <Text style={styles.headerText}>CUSTOMER NAME</Text>
          </View>
          <View style={[styles.cell, { width: COL_WIDTHS.loadedFrom }]}>
            <Text style={styles.headerText}>LOADED FROM</Text>
          </View>
          <View style={[styles.cell, { width: COL_WIDTHS.containerNumber }]}>
            <Text style={styles.headerText}>CONTAINER NUMBER</Text>
          </View>
          <View style={[styles.cell, { width: COL_WIDTHS.size }]}>
            <Text style={styles.headerText}>SIZE</Text>
          </View>
          <View style={[styles.cell, { width: COL_WIDTHS.dgType }]}>
            <Text style={styles.headerText}>DG/NON DG</Text>
          </View>
          <View style={[styles.cell, { width: COL_WIDTHS.exit }]}>
            <Text style={styles.headerText}>EXIT</Text>
          </View>
          <View style={[styles.cell, { width: "61.95%" }]}>
            <Text style={[styles.headerText, { fontSize: 6.5 }]}>EXPENSE IN USD</Text>
          </View>
          <View style={[styles.cell, { width: COL_WIDTHS.totalUsd }]}>
            <Text style={styles.headerText}>TOTAL IN{"\n"}USD</Text>
          </View>
        </View>

        {/* Header Row 2 (Expense Labels) */}
        <View style={styles.row}>
          <View style={[styles.cell, styles.firstColBorder, { width: "32%" }]} />
          {EXPENSE_FIELDS.map((field) => (
            <View key={field.key} style={[styles.cell, { width: COL_WIDTHS.expense }]}>
              <Text style={styles.headerText}>{field.label}</Text>
            </View>
          ))}
          <View style={[styles.cell, { width: COL_WIDTHS.totalUsd }]} />
        </View>

        {/* Container Rows */}
        {containers.map((item, idx) => (
          <View key={idx} style={styles.row} wrap={false}>
            <View style={[styles.cell, styles.firstColBorder, { width: COL_WIDTHS.sl }]}>
              <Text style={styles.centerText}>{idx + 1}</Text>
            </View>
            <View style={[styles.cell, { width: COL_WIDTHS.customerName }]}>
              <Text style={styles.centerText}>{item.customerName || ""}</Text>
            </View>
            <View style={[styles.cell, { width: COL_WIDTHS.loadedFrom }]}>
              <Text style={styles.centerText}>{item.loadedFrom || ""}</Text>
            </View>
            <View style={[styles.cell, { width: COL_WIDTHS.containerNumber }]}>
              <Text style={styles.centerText}>{item.containerNumber || ""}</Text>
            </View>
            <View style={[styles.cell, { width: COL_WIDTHS.size }]}>
              <Text style={styles.centerText}>{item.size || ""}</Text>
            </View>
            <View style={[styles.cell, { width: COL_WIDTHS.dgType }]}>
              <Text style={styles.centerText}>{item.dgType || ""}</Text>
            </View>
            <View style={[styles.cell, { width: COL_WIDTHS.exit }]}>
              <Text style={styles.centerText}>{item.exit || ""}</Text>
            </View>
            {EXPENSE_FIELDS.map((field) => {
              const val = toNumber(item[field.key]);
              const isYellow = field.alwaysYellow || (field.highlightNonZero && val > 0);
              return (
                <View
                  key={field.key}
                  style={[styles.cell, { width: COL_WIDTHS.expense }, isYellow && styles.yellowBg]}
                >
                  <Text style={styles.rightText}>{formatUsd(val)}</Text>
                </View>
              );
            })}
            <View style={[styles.cell, { width: COL_WIDTHS.totalUsd }]}>
              <Text style={styles.rightText}>{formatUsdAlways(getRowTotal(item))}</Text>
            </View>
          </View>
        ))}

        {/* Extra Charge Rows */}
        {extraCharges.map((extra, idx) => (
          <View key={idx} style={styles.row} wrap={false}>
            <View style={[styles.cell, styles.firstColBorder, { width: "32%" }]}>
              <Text style={styles.centerText}>{extra.label || ""}</Text>
            </View>
            <View style={[styles.cell, styles.yellowBg, { width: COL_WIDTHS.expense }]}>
              <Text style={styles.rightText}>{formatUsd(extra.amount)}</Text>
            </View>
            <View style={[styles.cell, { width: "63.87%" }]} />
          </View>
        ))}

        {/* Grand Total Row */}
        <View style={styles.row} wrap={false}>
          <View style={[styles.cell, styles.firstColBorder, { width: "32%" }]}>
            <Text style={[styles.headerText, { fontSize: 6 }]}>TOTAL IN USD</Text>
          </View>
          {EXPENSE_FIELDS.map((field) => (
            <View key={field.key} style={[styles.cell, { width: COL_WIDTHS.expense }]}>
              <Text style={[styles.rightText, styles.bold]}>
                {formatUsdAlways(columnTotals[field.key])}
              </Text>
            </View>
          ))}
          <View style={[styles.cell, { width: COL_WIDTHS.totalUsd }]}>
            <Text style={styles.grandTotalText}>{formatUsdAlways(grandTotal)}</Text>
          </View>
        </View>
      </Page>
    </Document>
  );
};

export default ContainerCostPDF;
