import React from 'react';
import { TextField, TextFieldProps } from '@mui/material';

export type SampleTextFieldProps = TextFieldProps & {
  sample?: string;
};

const SampleTextField = React.forwardRef<HTMLDivElement, SampleTextFieldProps>(
  ({ sample, onFocus, onBlur, ...rest }, ref) => {
    return (
      <TextField
        ref={ref}
        {...rest}
        placeholder={sample}
        onFocus={(event) => {
          event.currentTarget.placeholder = '';
          onFocus?.(event);
        }}
        onBlur={(event) => {
          if (sample) {
            event.currentTarget.placeholder = sample;
          }
          onBlur?.(event);
        }}
      />
    );
  }
);

SampleTextField.displayName = 'SampleTextField';

export default SampleTextField;