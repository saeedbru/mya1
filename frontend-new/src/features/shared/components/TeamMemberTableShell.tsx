import React from 'react';
import { Paper, Table, TableBody, TableContainer, TableHead, TableRow } from '@mui/material';
import type { TableContainerProps } from '@mui/material';

interface TeamMemberTableShellProps {
  minWidth?: number | string;
  head: React.ReactNode;
  children: React.ReactNode;
  containerComponent?: TableContainerProps['component'];
  containerVariant?: 'outlined' | 'elevation';
  containerSx?: Record<string, unknown>;
  tableSx?: Record<string, unknown>;
}

export const TeamMemberTableShell: React.FC<TeamMemberTableShellProps> = ({
  minWidth,
  head,
  children,
  containerComponent = Paper,
  containerVariant = 'outlined',
  containerSx,
  tableSx,
}) => {
  return (
    <TableContainer component={containerComponent} variant={containerComponent === Paper ? containerVariant : undefined} sx={{ overflowX: 'auto', ...containerSx }}>
      <Table size="small" sx={{ ...(minWidth ? { minWidth } : {}), ...tableSx }}>
        <TableHead>
          <TableRow>{head}</TableRow>
        </TableHead>
        <TableBody>{children}</TableBody>
      </Table>
    </TableContainer>
  );
};
