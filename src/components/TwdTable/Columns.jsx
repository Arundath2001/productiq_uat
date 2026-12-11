import { Checkbox } from "./ui";
import {
  Actions,
  Address,
  Amount,
  BadgeCell,
  BundleCell,
  CollaboratorCell,
  DateAndTime,
  DefaultColumns,
  DropDown,
  Id,
  InputColumns,
  Profile,
  ProgressColumns,
} from "./Row";

const componentMap = {
  dropdown: (props) => <DropDown {...props} />,
  amount: (props) => <Amount {...props} />,
  date: (props) => <DateAndTime {...props} />,
  profile: (props) => <Profile {...props} />,
  id: (props) => <Id {...props} />,
  address: (props) => <Address {...props} />,
  badge: (props) => <BadgeCell {...props} />,
  bundle: (props) => <BundleCell {...props} />,
  collaborator: (props) => <CollaboratorCell {...props} />,
  progress: (props) => <ProgressColumns {...props} />,
  input: (props) => <InputColumns {...props} />,
  default: (props) => <DefaultColumns {...props} />,
};

const GenerateColumns = ({ columns: requirement = [], serialOffset = 0, selectable = false }) => {
  const columns = [];

  if (selectable) {
    columns.push({
      id: "select",
      header: ({ table }) => (
        <div className="flex items-center justify-center">
          <Checkbox
            color="error"
            checked={table.getIsAllRowsSelected()}
            indeterminate={table.getIsSomeRowsSelected()}
            onChange={table.getToggleAllRowsSelectedHandler()}
          />
        </div>
      ),
      cell: ({ row }) => (
        <div className="flex items-center justify-center">
          <Checkbox
            checked={row.getIsSelected()}
            disabled={!row.getCanSelect()}
            indeterminate={row.getIsSomeSelected()}
            onChange={row.getToggleSelectedHandler()}
          />
        </div>
      ),
      enableSorting: false,
      enableHiding: false,
      className: "w-11 text-center",
    });
  }

  columns.push({
    id: "serialNumber",
    accessorKey: "serialNumber",
    header: "#",
    cell: ({ row }) => (
      <span className="inline-flex h-6 min-w-6 items-center justify-center rounded-md bg-slate-100 px-1.5 text-[11px] font-semibold text-slate-600 tabular-nums">
        {row.index + 1 + serialOffset}
      </span>
    ),
    enableSorting: false,
    enableHiding: false,
    className: "w-12 text-center",
  });

  for (const col of requirement) {
    const { label, field, type, enableHiding, enableSorting, actions, icon } = col;

    if (Array.isArray(actions) && field) {
      columns.push({
        id: field,
        accessorKey: field,
        header: "Actions",
        cell: (props) => <Actions {...props} col={col} />,
        enableSorting: false,
        enableHiding: false,
        className: col.className || "w-24 text-center",
      });
    }

    if (!label || !field || actions) continue;

    const renderer =
      typeof col.render === "function"
        ? (props) => col.render({ ...props, col })
        : componentMap[type] || componentMap.default;

    let header = label;
    let viewLabel = label;

    if (icon) {
      header = (
        <div
          className="inline-flex items-center gap-1.5"
          data-tooltip
          data-tooltip-content={label}
        >
          {icon}
          <span className="sr-only">{label}</span>
        </div>
      );

      viewLabel = (
        <div className="flex items-center gap-2">
          {icon}
          {label && <span>{label}</span>}
        </div>
      );
    }

    columns.push({
      id: field,
      accessorKey: field,
      label,
      viewLabel,
      header,
      cell: (props) => renderer({ ...props, col }),
      hasCustomRender: typeof col.render === "function",
      enableSorting: Boolean(enableSorting),
      enableHiding: Boolean(enableHiding),
      className: col.className || "",
      sortingKey: col?.sortingKey || null,
    });
  }

  return columns;
};

export default GenerateColumns;
