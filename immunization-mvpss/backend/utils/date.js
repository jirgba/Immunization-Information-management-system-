function calculateAgeInMonths(dateOfBirth) {
    const dob = new Date(dateOfBirth);
    const now = new Date();

    if (Number.isNaN(dob.getTime())) {
        return NaN;
    }

    let months = (now.getFullYear() - dob.getFullYear()) * 12;
    months += now.getMonth() - dob.getMonth();

    if (now.getDate() < dob.getDate()) {
        months -= 1;
    }

    return months;
}

function toDateOnly(dateInput) {
    const date = new Date(dateInput);
    if (Number.isNaN(date.getTime())) {
        return null;
    }

    return new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
}

module.exports = {
    calculateAgeInMonths,
    toDateOnly
};