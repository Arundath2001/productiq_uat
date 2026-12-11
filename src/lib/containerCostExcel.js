import ExcelJS from "exceljs";
import { EXPENSE_FIELDS, toNumber } from "./containerCostConfig";

const thinBorder = {
  top: { style: "thin" },
  left: { style: "thin" },
  bottom: { style: "thin" },
  right: { style: "thin" },
};

const yellowFill = {
  type: "pattern",
  pattern: "solid",
  fgColor: { argb: "FFFFFF00" },
};

const usdFormat = '$ #,##0.00;($ #,##0.00);"$ -"';

const columnLetter = (index) => {
  let num = index;
  let letters = "";
  while (num > 0) {
    const rem = (num - 1) % 26;
    letters = String.fromCharCode(65 + rem) + letters;
    num = Math.floor((num - 1) / 26);
  }
  return letters;
};

export const exportContainerCostExcel = async (sheetData) => {
  const containers = sheetData?.containers || [];
  const extraCharges = sheetData?.extraCharges || [];
  const title =
    sheetData?.title ||
    `${sheetData?.voyageName ? `${sheetData.voyageName} ` : ""}TOTAL COST for ${containers.length} containers${
      sheetData?.portName ? ` - ${sheetData.portName}` : ""
    }`;

  const workbook = new ExcelJS.Workbook();
  const worksheet = workbook.addWorksheet("Container Cost", {
    pageSetup: {
      paperSize: 9,
      orientation: "landscape",
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 0,
    },
  });

  // Total 23 columns: A..G (7 info cols), H..V (15 expense cols), W (1 total col)
  worksheet.columns = [
    { key: "sl", width: 5 },
    { key: "customerName", width: 16 },
    { key: "loadedFrom", width: 22 },
    { key: "containerNumber", width: 16 },
    { key: "size", width: 11 },
    { key: "dgType", width: 10 },
    { key: "exit", width: 9 },
    ...EXPENSE_FIELDS.map((field) => ({ key: field.key, width: 13 })),
    { key: "totalUsd", width: 15 },
  ];

  // Row 1: Title
  worksheet.mergeCells("A1:W1");
  const titleCell = worksheet.getCell("A1");
  titleCell.value = title;
  titleCell.font = { bold: true, size: 12, name: "Calibri" };
  titleCell.alignment = { horizontal: "center", vertical: "middle" };
  worksheet.getRow(1).height = 24;
  for (let c = 1; c <= 23; c++) {
    worksheet.getCell(1, c).border = thinBorder;
  }

  // Row 2: Top group header ("EXPENSE IN USD" over H2:V2)
  worksheet.mergeCells("H2:V2");
  const expenseGroupCell = worksheet.getCell("H2");
  expenseGroupCell.value = "EXPENSE IN USD";
  expenseGroupCell.font = { bold: true, size: 11, name: "Calibri" };
  expenseGroupCell.alignment = { horizontal: "center", vertical: "middle" };

  const totalUsdTopCell = worksheet.getCell("W2");
  totalUsdTopCell.value = "TOTAL IN";
  totalUsdTopCell.font = { bold: true, size: 10, name: "Calibri" };
  totalUsdTopCell.alignment = { horizontal: "center", vertical: "bottom" };

  worksheet.getRow(2).height = 20;

  // Row 3: Column headers
  const leftHeaders = [
    "SL",
    "CUSTOMER NAME",
    "LOADED FROM",
    "CONTAINER NUMBER",
    "SIZE",
    "DG/NON DG",
    "EXIT",
  ];
  leftHeaders.forEach((label, idx) => {
    const col = idx + 1;
    worksheet.mergeCells(2, col, 3, col);
    const cell = worksheet.getCell(2, col);
    cell.value = label;
    cell.font = { bold: true, size: 9, name: "Calibri" };
    cell.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
  });

  EXPENSE_FIELDS.forEach((field, idx) => {
    const cell = worksheet.getCell(3, 8 + idx);
    cell.value = field.label;
    cell.font = { bold: true, size: 8.5, name: "Calibri" };
    cell.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
  });

  const totalUsdBottomCell = worksheet.getCell("W3");
  totalUsdBottomCell.value = "USD";
  totalUsdBottomCell.font = { bold: true, size: 10, name: "Calibri" };
  totalUsdBottomCell.alignment = { horizontal: "center", vertical: "middle" };

  worksheet.getRow(3).height = 52;
  for (let r = 2; r <= 3; r++) {
    for (let c = 1; c <= 23; c++) {
      worksheet.getCell(r, c).border = thinBorder;
    }
  }

  // Data rows start at row 4
  const startDataRow = 4;
  containers.forEach((item, index) => {
    const rowNumber = startDataRow + index;
    const rowValues = [
      index + 1,
      item.customerName || "",
      item.loadedFrom || "",
      item.containerNumber || "",
      item.size || "",
      item.dgType || "",
      item.exit || "",
      ...EXPENSE_FIELDS.map((field) => toNumber(item[field.key])),
      { formula: `SUM(H${rowNumber}:V${rowNumber})`, result: 0 },
    ];

    const row = worksheet.addRow(rowValues);
    row.height = 20;

    for (let c = 1; c <= 23; c++) {
      const cell = row.getCell(c);
      cell.border = thinBorder;
      cell.font = { size: 9, name: "Calibri" };

      if (c <= 7) {
        cell.alignment = { horizontal: "center", vertical: "middle" };
      } else {
        cell.numFmt = usdFormat;
        cell.alignment = { horizontal: "right", vertical: "middle" };
      }

      if (c >= 8 && c <= 22) {
        const field = EXPENSE_FIELDS[c - 8];
        const val = toNumber(item[field.key]);
        if (field.alwaysYellow || (field.highlightNonZero && val > 0)) {
          cell.fill = yellowFill;
        }
      }
    }
  });

  // Extra charges rows (value placed in MESSINA col H)
  extraCharges.forEach((extra) => {
    const row = worksheet.addRow([]);
    const r = row.number;
    row.height = 20;

    worksheet.mergeCells(`A${r}:G${r}`);
    const labelCell = worksheet.getCell(`A${r}`);
    labelCell.value = extra.label || "";
    labelCell.font = { size: 9, name: "Calibri" };
    labelCell.alignment = { horizontal: "center", vertical: "middle" };

    const amountCell = worksheet.getCell(`H${r}`);
    amountCell.value = toNumber(extra.amount);
    amountCell.numFmt = usdFormat;
    amountCell.fill = yellowFill;
    amountCell.font = { size: 9, name: "Calibri" };
    amountCell.alignment = { horizontal: "right", vertical: "middle" };

    for (let c = 1; c <= 23; c++) {
      worksheet.getCell(r, c).border = thinBorder;
    }
  });

  const lastContentRow = worksheet.lastRow ? worksheet.lastRow.number : 3;

  // Grand total row
  const totalRow = worksheet.addRow([]);
  const tr = totalRow.number;
  totalRow.height = 24;

  worksheet.mergeCells(`A${tr}:G${tr}`);
  const totalLabelCell = worksheet.getCell(`A${tr}`);
  totalLabelCell.value = "TOTAL IN USD";
  totalLabelCell.font = { bold: true, size: 10, name: "Calibri" };
  totalLabelCell.alignment = { horizontal: "center", vertical: "middle" };

  for (let c = 8; c <= 22; c++) {
    const colLtr = columnLetter(c);
    const cell = worksheet.getCell(tr, c);
    cell.value = {
      formula: lastContentRow >= startDataRow ? `SUM(${colLtr}${startDataRow}:${colLtr}${lastContentRow})` : "0",
      result: 0,
    };
    cell.numFmt = usdFormat;
    cell.font = { bold: true, size: 9, name: "Calibri" };
    cell.alignment = { horizontal: "right", vertical: "middle" };
  }

  const grandTotalCell = worksheet.getCell(`W${tr}`);
  grandTotalCell.value = {
    formula: `SUM(H${tr}:V${tr})`,
    result: 0,
  };
  grandTotalCell.numFmt = usdFormat;
  grandTotalCell.font = { bold: true, size: 10, name: "Calibri", color: { argb: "FFFF0000" } };
  grandTotalCell.alignment = { horizontal: "right", vertical: "middle" };

  for (let c = 1; c <= 23; c++) {
    worksheet.getCell(tr, c).border = thinBorder;
  }

  const safeTitle = title.replace(/[<>:"/\\|?*]/g, "_");
  const buffer = await workbook.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = `${safeTitle}.xlsx`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(link.href);
};
